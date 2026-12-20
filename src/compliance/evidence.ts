import type { Page } from "playwright-core";
import { analyzeDocument, policyTextLimit } from "../policy.ts";

import { collectDisclosureSignals, type Signal } from "./signals.ts";

export type { Signal } from "./signals.ts";
export type Evidence = {
  matches: Set<Signal>;
  partial: boolean;
  unresolved?: Set<Signal>;
};

// These are topic references without enough context to infer a disclosure.
// They can limit a negative decision but cannot satisfy a checklist rule.
const topics: [Signal, RegExp][] = [
  ["retention", /\b(?:data retention|retention (?:period|policy|schedule)|how long we (?:store|keep|retain))\b|보유\s*(?:및\s*이용\s*)?기간/i],
  ["purpose", /\b(?:purposes? (?:of|for) (?:data )?processing|how we use your (?:information|data))\b|개인정보.{0,10}처리\s*목적/i],
  ["basis", /\b(?:lawful (?:grounds|bases)|legal (?:grounds|bases)|(?:lawful|legal) basis for processing|legitimate interests?)\b|법적\s*근거/i],
  ["access", /\b(?:your (?:privacy|data protection|data subject) rights|rights of data subjects?)\b|정보주체.{0,12}권리/i],
  ["disposal", /\b(?:data (?:disposal|destruction)|deletion (?:method|procedure)|anonymi[sz]ation (?:on|after) deletion)\b|파기\s*(?:절차|방법)/i],
  ["exercise", /\b(?:exercis(?:e|ing) (?:your|these) (?:privacy )?rights|privacy requests?)\b|권리\s*행사/i],
  ["complaint", /\b(?:data protection (?:authorit(?:y|ies)|regulator)|supervisory authorit(?:y|ies))\b|침해\s*신고/i],
];

export function extractEvidence(text: string, analysis = analyzeDocument(text)): Evidence {
  const matches = new Set<Signal>();
  for (const f of analysis.findings) {
    if (f.action === "Sharing" || f.action === "Sale") {
      matches.add("sharing");
      if (f.recipients.some(value => value !== "unclassified recipient")) matches.add("recipients");
    } else if (f.action === "Listed recipients") matches.add("recipients");
    else if (f.data.length) matches.add(f.conditions.includes("examples") ? "examples" : "categories");
  }
  const body = text.slice(0, policyTextLimit);
  const skipped = collectDisclosureSignals(body, matches);
  const headerOnly = matches.size > 0 && [...matches].every(key =>
    key === "updated" || key === "contact" || key === "officer" || key === "controller" || key === "safeguard");
  const partial = headerOnly || skipped || analysis.coverage.truncated || !!analysis.coverage.skippedClauses;
  // An error page, a title or an unsupported language is insufficient for negative findings.
  if (matches.size || /\bwe (?:collect|use|process|share|retain) (?:your |personal |information|data)|개인정보.{0,35}(?:수집|이용|처리|보관)(?:합|하|됩)/i.test(text.slice(0, policyTextLimit))) {
    matches.add("policy");
  }
  const unresolved = new Set(topics.filter(([key, re]) => !matches.has(key) && re.test(body)).map(([key]) => key));
  return { matches, partial, unresolved };
}

export type EvidenceSource = {
  scope: "policy" | "collection" | "consent";
  source: string;
  evidence?: Evidence;
};

// Look only inside explicitly identified, visible notices. No links are opened.
export async function readFormNotices(page: Page, source: string): Promise<EvidenceSource[]> {
  const notices = await page.evaluate(limit => {
    const found: { scope: "collection" | "consent"; text: string }[] = [];
    for (const element of document.querySelectorAll<HTMLElement>("section,article,aside,[role=region],[aria-label]")) {
      const label = (element.getAttribute("aria-label") ||
        element.querySelector(":scope > :is(h1,h2,h3,h4,h5,h6,[role=heading])")?.textContent || "").trim();
      const scope = /^(?:California )?Notice at Collection[:.]?$/i.test(label) ? "collection" :
        /^(?:개인정보\s*수집\s*(?:및|·|ㆍ)?\s*이용\s*동의(?:서)?|consent to (?:the )?collection and use of personal (?:information|data))$/i.test(label)
          ? "consent" : null;
      if (!scope || !element.getClientRects().length || getComputedStyle(element).visibility !== "visible" ||
          element.closest('[hidden],[aria-hidden=true],form input,textarea,select,[contenteditable]')) continue;
      found.push({ scope, text: element.innerText.slice(0, limit) });
      if (found.length === 4) break;
    }
    return found;
  }, policyTextLimit + 1);
  return notices.map(({ scope, text }) => ({ scope, source, evidence: extractEvidence(text) }));
}

// Report coverage independently from the priority of any single disclosure.
export function policyCoverage(documents: EvidenceSource[]) {
  const policies = documents.filter(doc => doc.scope === "policy");
  if (!policies.length) return "missing";
  const readable = policies.filter(doc => doc.evidence?.matches.has("policy"));
  if (!readable.length) return "unavailable";
  if (readable.length < policies.length || readable.some(doc => doc.evidence?.partial)) return "partial";
  return "readable";
}
