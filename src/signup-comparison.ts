import { formData, policyAliases } from "./core/categories.ts";
import type { analyzeDocument } from "./policy.ts";
import type { SignupFields } from "./signup.ts";

type Policy = Pick<ReturnType<typeof analyzeDocument>, "findings" | "rules">;
export interface ComparisonRow {
  field: string;
  form: "Required" | "Optional" | "Unknown" | "Not shown";
  policy: string;
  signal: "HIGH" | "REVIEW" | "MATCH" | "UNKNOWN" | "INFO";
}

export interface SignupComparison {
  rows: ComparisonRow[];
  note?: string;
}

const statuses = { required: "Required", optional: "Optional", unknown: "Unknown" } as const;
const order = { HIGH: 0, REVIEW: 1, MATCH: 2, UNKNOWN: 2, INFO: 3 };

type PolicyInput = Policy | "skipped" | "unavailable";
type FormStatus = ComparisonRow["form"];
type Decision = Pick<ComparisonRow, "signal" | "policy">;
type Evidence = ReturnType<typeof indexPolicy>;

function decision(signal: Decision["signal"], policy: string): Decision {
  return { signal, policy };
}

function indexPolicy(policy: PolicyInput) {
  const signup = new Set<string>();
  const stated = new Set<string>();
  const broader = new Set<string>();
  const analysis = typeof policy === "string" ? undefined : policy;
  const rules = analysis?.rules;
  for (const finding of analysis?.findings ?? []) {
    if (finding.action === "At signup") {
      for (const item of finding.data) {
        signup.add(item);
        if (!finding.conditions.includes("examples")) stated.add(item);
      }
    } else if (finding.action === "Other collection" || finding.action === "Account details") {
      for (const item of finding.data) broader.add(item);
    }
  }
  const hasList = [...stated].some(item => formData.has(item));
  const examplesOnly = !hasList && [...signup].some(item => formData.has(item));
  return { signup, stated, broader, rules, hasList, examplesOnly };
}

function fieldCategories(field: string, { signup, broader, rules }: Evidence) {
  if ((field === "first name" || field === "last name") &&
      (signup.has(field) || rules?.excluded.includes(field) || (!signup.has("name") && broader.has(field)))) {
    return [field];
  }
  if (field === "name" && !signup.has("name") && (signup.has("first name") || signup.has("last name"))) {
    return ["first name", "last name"];
  }
  return policyAliases.get(field) ?? [field];
}

function compareRequirements(field: string, form: FormStatus, items: string[], evidence: Evidence): Decision | undefined {
  const { signup, rules } = evidence;
  if (!rules) return undefined;
  const excluded = items.filter(item => rules.excluded.includes(item));
  if (excluded.length) {
    if (excluded.some(item => signup.has(item))) return decision("REVIEW", "Conflicting collection statements");
    return decision(form === "Required" && items.length === 1 ? "HIGH" : "REVIEW", "Does not collect " + excluded.join(", "));
  }
  if (field === "email or phone") {
    const oneRequired = rules.required.includes(field);
    const oneOptional = rules.optional.includes(field);
    const separate = items.some(item => rules.required.includes(item));
    const bothOptional = items.every(item => rules.optional.includes(item));
    if (oneRequired && oneOptional || separate && (oneRequired || oneOptional)) return decision("REVIEW", "Conflicting requirements");
    if (oneRequired) return decision(form === "Optional" ? "REVIEW" : "MATCH", "One contact method required");
    if (oneOptional) return decision(form === "Required" ? "HIGH" : "MATCH", "Contact choice optional");
    if (bothOptional && form === "Required") return decision("REVIEW", "Both individually optional");
    if (separate && items.every(item => signup.has(item))) return decision("REVIEW", "Individual method required");
  }
  if (items.length === 1) {
    const [item] = items;
    if (item === "email" || item === "phone") {
      if (rules.required.includes("email or phone")) return decision("REVIEW", "One of email or phone required");
      if (rules.optional.includes("email or phone") && form === "Required") return decision("HIGH", "Contact choice optional");
    }
    const optional = rules.optional.includes(item);
    const required = rules.required.includes(item);
    if (optional && required) return decision("REVIEW", "Conflicting requirements");
    if (optional) return decision(form === "Required" ? "HIGH" : "MATCH", "Optional at signup");
    if (required) return decision(form === "Optional" ? "REVIEW" : "MATCH", "Required at signup");
  }
  return undefined;
}

function compareDisclosure(field: string, form: FormStatus, items: string[], evidence: Evidence): Decision {
  const { signup, stated, broader, hasList, examplesOnly } = evidence;
  const gap = hasList ? "REVIEW" : "UNKNOWN";
  const absent = items.filter(item => !signup.has(item));
  if (!absent.length) {
    const example = !items.every(item => stated.has(item));
    if (field === "email or phone") {
      // Examples alone cannot establish that a visitor must supply one contact method.
      if (form === "Required" && example) {
        return decision("REVIEW", items.some(item => stated.has(item))
          ? "One option only in signup examples" : "Examples only, requirement unclear");
      }
      return decision("MATCH", example ? "Both in signup examples" : "Both listed at signup");
    }
    if (items[0] === "name" && field !== "name") return decision("MATCH", example ? "Name in signup examples" : "Name listed at signup");
    return decision("MATCH", example ? "In signup examples" : "Listed at signup");
  }
  if (field === "birth date" && signup.has("age")) {
    // Even an example gives us a concrete difference in precision to review.
    return decision("REVIEW", "Age only (less specific)");
  }
  const unconfirmed = form === "Required" ? "REVIEW" : gap;
  if (absent.length < items.length) {
    return decision(field === "email or phone" ? unconfirmed : gap, "No signup match for " + absent.join(", "));
  }
  if (items.every(item => broader.has(item))) {
    return decision(unconfirmed, items[0] === "name" ? "Name listed, timing unclear" : "Listed outside signup only");
  }
  if (examplesOnly) return decision(unconfirmed, "Not in signup examples");
  return decision(gap, hasList ? "No collection match" : "No signup list found");
}

export function compareSignup(fields: SignupFields, policy: PolicyInput): SignupComparison {
  const rows: ComparisonRow[] = [];
  const evidence = indexPolicy(policy);
  const { signup, examplesOnly } = evidence;
  const seen = new Set<string>();

  function compare(field: string, form: FormStatus): ComparisonRow {
    if (typeof policy === "string") {
      return { field, form, signal: "UNKNOWN", policy: policy === "skipped" ? "Check skipped" : "Unavailable" };
    }
    const items = fieldCategories(field, evidence);
    for (const item of items) seen.add(item);
    const requirement = compareRequirements(field, form, items, evidence);
    if (!requirement && field === "birth date" && !signup.has(field)) seen.add("age");
    const result = requirement ?? compareDisclosure(field, form, items, evidence);
    return { field, form, ...result };
  }

  for (const status of ["required", "optional", "unknown"] as const) {
    for (const field of fields[status]) rows.push(compare(field, statuses[status]));
  }
  if (!rows.length) return { rows, note: "No recognized signup fields to compare." };
  for (const field of signup) {
    if (formData.has(field) && !seen.has(field)) {
      rows.push({ ...compare(field, "Not shown"), signal: "INFO" });
    }
  }
  rows.sort((a, b) => order[a.signal] - order[b.signal]);
  let note;
  if (policy === "skipped") note = "Linked policies skipped.";
  else if (policy === "unavailable") note = "No readable privacy policy available for comparison.";
  else if (examplesOnly) note = "Signup examples may cover only some of the fields.";
  else if (rows.some(row => row.signal === "REVIEW")) note = "Check the policy wording and when each field is collected.";
  return { rows, note };
}
