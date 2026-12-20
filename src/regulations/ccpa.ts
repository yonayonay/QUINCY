import type { EvidenceSource } from "../compliance/evidence.ts";
import type { Regulation, RuleDecision } from "./types.ts";

const page = (n: number) => "https://cppa.ca.gov/regulations/pdf/ccpa_statute_eff_20260101.pdf#page=" + n;

// A denial can resolve these conditional checks only in the absence of
// conflicting statements. Consent notices are outside both checks.
function resolveSale(documents: EvidenceSource[], check: "sale" | "optOut"): RuleDecision | undefined {
  const relevant = documents.filter(doc => doc.scope !== "consent");
  const denial = relevant.filter(doc => doc.evidence?.matches.has("noSaleOrShare"));
  if (!denial.length) return undefined;
  const positive = relevant.filter(doc => doc.evidence?.matches.has("saleOrShare") || doc.evidence?.matches.has("sharing"));
  if (positive.length) {
    return { status: "REVIEW", reason: "A denial and a transfer statement coexist. Check their definitions and scope.",
      sources: [...denial, ...positive] };
  }
  if (check === "sale" && denial.some(doc => doc.scope === "collection")) {
    return { status: "FOUND", reason: "The notice expressly denies both sale and sharing.", sources: denial };
  }
  const complete = relevant.every(doc => doc.evidence?.matches.has("policy") && !doc.evidence.partial);
  if (check === "optOut" && complete && !relevant.some(doc => doc.evidence?.matches.has("optOut"))) {
    return { status: "N/A", reason: "The documents deny both sale and sharing. This conditional label relies on that statement alone.",
      sources: denial };
  }
  return undefined;
}

export const ccpa: Regulation = {
  region: "California, USA", name: "CCPA/CPRA", effective: "2026-01-01", reviewed: "2026-12-15",
  rules: [
    {
      title: "Notice at collection", reference: "11 CCR §7012(c)", url: page(25),
      scope: "collection", all: ["policy"], check: "presence",
      guidance: "Check notice availability at or before collection. A visible section alone cannot establish timing.",
    },
    {
      title: "Data categories", reference: "11 CCR §7012(e)(1)", url: page(25),
      scope: "collection", all: ["categories"], related: ["examples"],
      guidance: "Check categories in the collection notice, including sensitive information where relevant.",
    },
    {
      title: "Collection purposes", reference: "11 CCR §7012(e)(2)", url: page(25),
      scope: "collection", all: ["purpose"],
      guidance: "Check the collection and use purposes for each category in the notice.",
    },
    {
      title: "Sale or sharing", reference: "11 CCR §7012(e)(3)", url: page(25),
      scope: "collection", all: ["saleOrShare"], related: ["sharing", "noSaleOrShare"],
      resolve: documents => resolveSale(documents, "sale"),
      guidance: "Check the sale or sharing statement for each category. Ordinary transfers may fall outside those definitions.",
    },
    {
      title: "Retention or criteria", reference: "11 CCR §7012(e)(4)", url: page(26),
      scope: "collection", all: ["retention"],
      guidance: "Check how long each category is kept or, if that is impossible, the criteria used.",
    },
    {
      title: "Sale or sharing opt-out", reference: "11 CCR §7011(e)(2)(D)", url: page(23),
      conditional: true, all: ["optOut"], related: ["saleOrShare"],
      resolve: documents => resolveSale(documents, "optOut"),
      guidance: "If the business sells or shares data, check how it describes this right. The opt-out mechanism is untested.",
    },
    {
      title: "Know, delete, correct", reference: "11 CCR §7011(e)(2)(A–C)", url: page(23),
      all: ["access", "deletion", "correction"],
      guidance: "Check explanations of the rights to know, delete and correct personal information.",
    },
    {
      title: "Request methods", reference: "11 CCR §7011(e)(3)(A)", url: page(23),
      all: ["exercise"],
      guidance: "Check how consumers can submit requests to exercise California privacy rights.",
    },
    {
      title: "Policy update date", reference: "11 CCR §7011(e)(4)", url: page(24),
      all: ["updated"],
      guidance: "Look for a dated statement identifying the last update to the privacy policy.",
    },
    {
      title: "Proportionality", reference: "Civil Code §1798.100(c)", url: "https://cppa.ca.gov/pdf/20260101_ccpa_statute.pdf#page=3",
      check: "minimization", all: [],
      guidance: "Review necessity and proportionality for each purpose. Signup discrepancies are only prompts for review.",
    },
  ],
};
