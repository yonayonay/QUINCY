import { ccpa } from "../regulations/ccpa.ts";
import { gdpr } from "../regulations/gdpr.ts";
import { pipa } from "../regulations/pipa.ts";
import type { Rule } from "../regulations/types.ts";
import type { SignupComparison } from "../signup-comparison.ts";
import type { EvidenceSource, Signal } from "./evidence.ts";

export const regulations = { KR: pipa, EU: gdpr, "US-CA": ccpa };
export type Jurisdiction = keyof typeof regulations;
export const statuses = ["FOUND", "REVIEW", "NOT FOUND", "UNKNOWN", "N/A"] as const;
export type Status = typeof statuses[number];

export function parseAssessmentOptions(args: string[]) {
  const selected = new Set<Jurisdiction>();
  const remaining: string[] = [];
  let explain = false;
  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === "--explain") {
      explain = true;
    } else if (arg === "--jurisdiction" || arg.startsWith("--jurisdiction=")) {
      const value = arg === "--jurisdiction" ? args[++i] : arg.slice("--jurisdiction=".length);
      for (const token of (value ?? "").split(",")) {
        const code = token.trim().toUpperCase();
        if (!Object.hasOwn(regulations, code)) throw new Error("Use --jurisdiction KR, EU or US-CA, or a comma-separated list.");
        selected.add(code as Jurisdiction);
      }
    } else remaining.push(arg);
  }
  if (explain && !selected.size) throw new Error("Use --explain with --jurisdiction KR, EU or US-CA.");
  return { selected: [...selected], explain, remaining };
}

const names: Record<Signal, string> = {
  purpose: "specific purpose", retention: "period or duration criterion", controller: "controller identity",
  contact: "contact channel", officer: "privacy role", basis: "processing basis", refusal: "right to refuse",
  consequence: "consequences", obligation: "legal or contractual requirement", disposal: "destruction method",
  protectedTransfer: "international transfer with a stated safeguard",
  transfer: "international transfer", safeguard: "transfer safeguard or adequacy", withdrawal: "withdrawal",
  complaint: "supervisory complaint", access: "access", correction: "correction", deletion: "deletion",
  exercise: "request channel", optOut: "opt-out wording", noSaleOrShare: "denial of both sale and sharing",
  saleOrShare: "sale or sharing statement", updated: "update date", categories: "named categories",
  recipients: "recipient categories", sharing: "transfer statement", examples: "examples only", policy: "readable disclosure",
};

export type Result = { rule: Rule; status: Status; reason: string; sources: string[] };

function evaluate(rule: Rule, documents: EvidenceSource[], comparison?: SignupComparison): Result {
  const result = (status: Status, reason: string, sources: EvidenceSource[] = []): Result =>
    ({ rule, status, reason, sources: [...new Set(sources.map(doc => doc.source +
      (doc.scope === "collection" ? " (collection notice)" : doc.scope === "consent" ? " (consent notice)" : "")))] });
  const scope = rule.scope ?? "policy";
  const candidates = documents.filter(doc => doc.scope === scope);
  const has = (doc: EvidenceSource, key: Signal) => doc.evidence?.matches.has(key);
  const readable = candidates.filter(doc => has(doc, "policy"));
  const incomplete = readable.length !== candidates.length || readable.some(doc => doc.evidence?.partial);

  if (rule.check === "minimization") {
    const gaps = comparison?.rows.filter(row => row.form === "Required" &&
      (row.signal === "HIGH" || row.signal === "REVIEW")) ?? [];
    if (gaps.length) {
      const fields = gaps.map(row => row.field + " (" + row.policy + ")").join(", ");
      return result("REVIEW", "Required fields to check against purpose — " + fields + ".", readable);
    }
    return result("UNKNOWN", "The visible form and policy cannot establish necessity.", readable);
  }

  const decision = rule.resolve?.(documents);
  if (decision) return result(decision.status, decision.reason, decision.sources);

  const complete = readable.filter(doc => rule.all.every(key => has(doc, key)));
  if (complete.length) {
    return result("FOUND", "Recognized " + rule.all.map(key => names[key]).join(", ") + ".", complete);
  }

  const related = [...rule.all, ...(rule.related ?? [])];
  const matches = readable.filter(doc => related.some(key => has(doc, key)));
  if (matches.length) {
    const found = related.filter(key => matches.some(doc => has(doc, key)));
    return result("REVIEW", "Partial or separate evidence — " + found.map(key => names[key]).join(", ") + ".", matches);
  }
  if (scope !== "policy" && rule.check !== "presence") {
    const general = documents.filter(doc => doc.scope === "policy" && related.some(key => has(doc, key)));
    if (general.length) return result("REVIEW", scope === "collection"
      ? "Related policy text found. Check the notice presented at collection."
      : "Related policy text found. Check the notice presented when seeking consent.", general);
  }
  if (!readable.length) return result("UNKNOWN", candidates.length
    ? "The relevant document was unavailable or could not be interpreted."
    : "No readable " + (scope === "consent" ? "consent notice" : scope === "collection" ? "collection notice" : "privacy policy") +
      " was inspected.", candidates);
  if (incomplete) return result("UNKNOWN", "Some relevant text was unavailable or skipped.", candidates);
  if (readable.some(doc => rule.all.some(key => doc.evidence?.unresolved?.has(key)))) {
    return result("UNKNOWN", "The topic is mentioned but its scope or wording could not be resolved.", readable);
  }
  if (rule.conditional) return result("UNKNOWN", "The condition that triggers this duty is unverified.", readable);
  return result("NOT FOUND", "No matching disclosure in the inspected text. Check other notices and wording.", readable);
}

export function assess(code: Jurisdiction, documents: EvidenceSource[], comparison?: SignupComparison) {
  const law = regulations[code];
  return { code, law, results: law.rules.map(rule => evaluate(rule, documents, comparison)) };
}
export type Assessment = ReturnType<typeof assess>;
