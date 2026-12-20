import type { TrafficCategory } from "./core/categories.ts";
import { site } from "./linked-page.ts";
export { site };
import { renderSource, type SourceInfo } from "./site-source.ts";
import { renderJurisdiction, type JurisdictionInfo } from "./jurisdiction.ts";
import type { PolicyDocument, PolicyFinding } from "./policy.ts";
import { renderSignup, type SignupReport } from "./signup.ts";
import type { ComparisonRow, SignupComparison } from "./signup-comparison.ts";
import type { policyCoverage } from "./compliance/evidence.ts";
import { statuses, type Assessment, type Status } from "./compliance/assessment.ts";

export function website(input: string): URL {
  const address = input.trim();
  const explicit = /^https?:\/\//i.test(address);
  const url = URL.parse(explicit ? address : `https://${address}`);
  const looksLikeScheme = /^[a-z][a-z\d+-]*:/i.test(address) && !/^localhost:\d+/i.test(address);
  if (!url || url.username || url.password || (!explicit && looksLikeScheme) ||
      /^[/?#-]/.test(address) || /[\r\n\\]/.test(address)) {
    throw new Error("Enter a website such as example.com or an HTTP(S) URL without credentials.");
  }
  return url;
}

// Only these fixed categories enter the report. Names and values may both contain private data.
const labels = new Map<string, TrafficCategory>([
  ["email", "email"], ["emailaddress", "email"], ["useremail", "email"],
  ["tel", "phone"], ["phone", "phone"], ["phonenumber", "phone"], ["mobilephone", "phone"],
  ["firstname", "name"], ["lastname", "name"], ["fullname", "name"],
  ["givenname", "name"], ["familyname", "name"], ["username", "username"],
  ["postalcode", "postal code"], ["zipcode", "postal code"], ["streetaddress", "street address"],
  ["birthdate", "birth date"], ["dateofbirth", "birth date"], ["bday", "birth date"],
  ["lat", "coordinates"], ["latitude", "coordinates"], ["longitude", "coordinates"],
  ["lng", "coordinates"], ["lon", "coordinates"],
  ["userid", "user ID"], ["customerid", "user ID"], ["clientid", "client ID"],
  ["visitorid", "visitor ID"], ["deviceid", "device ID"], ["sessionid", "session ID"],
  ["gclid", "ad click ID"], ["fbclid", "ad click ID"], ["msclkid", "ad click ID"],
]);

const credentials = new Map<string, TrafficCategory>([
  ["password", "password"], ["passwd", "password"], ["authorization", "authorization"],
  ["accesstoken", "access token"], ["refreshtoken", "refresh token"], ["apikey", "API key"],
]);

function category(key: string, network = false) {
  const normalized = key.toLowerCase().replace(/[-_.]/g, "");
  return labels.get(normalized) ?? (network ? credentials.get(normalized) : undefined);
}

export function inputCategories(inputs: { type: string; name: string; autocomplete: string }[]) {
  const visible = new Set<string>();
  for (const input of inputs) {
    const token = input.autocomplete.split(/\s+/).at(-1) ?? "";
    const field = (token === "name" ? "name" : category(token)) ??
      category(input.type) ?? category(input.name);
    if (field) visible.add(field);
  }
  return [...visible].sort();
}

const bodyDepthLimit = 8;

function fieldHints(data: unknown) {
  const result = new Set<string>();
  let partial = false;
  function visit(key: string, value: unknown, depth: number) {
    if (value == null) return;
    if (depth > bodyDepthLimit) {
      partial = true;
      return;
    }
    if (Array.isArray(value)) {
      for (const item of value) visit(key, item, depth + 1);
      return;
    }
    if (typeof value === "object") {
      for (const [child, item] of Object.entries(value)) visit(child, item, depth + 1);
      return;
    }
    const name = key.replace(/(?:\[\d*\])+$/, "");
    const leaf = name.match(/\[([^\[\]]+)\]$/)?.[1];
    const hint = category(leaf ?? name, true);
    if (hint && String(value).trim()) result.add(hint);
  }
  if (data instanceof URLSearchParams) {
    for (const [key, value] of data) visit(key, value, 0);
  } else {
    visit("", data, 0);
  }
  return { hints: [...result].sort(), partial };
}

export function describeTraffic(url: URL, body: unknown, headers: Record<string, string>, initial: boolean) {
  const referer = headers.referer && URL.parse(headers.referer);
  const destination = site(url.hostname);
  const externalQuery = referer && referer.search && site(referer.hostname) !== destination;
  const payload = fieldHints(body);
  return {
    destination,
    initial,
    plainHttp: url.protocol === "http:",
    query: fieldHints(url.searchParams).hints,
    body: payload.hints,
    partialBody: payload.partial,
    credentialHeaders: Object.entries(headers).flatMap(([key, value]) => {
      const label = credentials.get(key.toLowerCase().replace(/^x-/, "").replace(/[-_]/g, ""));
      return label && value.trim() ? [label] : [];
    }),
    referrerQuery: externalQuery ? fieldHints(referer.searchParams).hints : null,
    browser: Boolean(headers["user-agent"]),
    language: Boolean(headers["accept-language"]),
  };
}

export interface Visit {
  destination: string;
  responses: ReturnType<typeof describeTraffic>[];
  unanswered?: ReturnType<typeof describeTraffic>[];
  incomplete: number;
  unreadBodies: number;
  inputs: string[];
  persistentCookies: number;
  sessionCookies: number;
  externalCookieSites: string[];
  storageKeys: number | null;
  source?: SourceInfo | null;
  jurisdiction?: JurisdictionInfo;
  policies?: PolicyDocument[];
  policyCoverage?: ReturnType<typeof policyCoverage>;
  signup?: SignupReport;
  comparison?: SignupComparison & { source?: string };
  assessments?: Assessment[];
  explain?: boolean;
}

type Priority = "HIGH" | "REVIEW" | "OK";

function badge(priority: Priority | ComparisonRow["signal"] | Status, colorDepth: number) {
  const label = `[${priority}]`;
  if (colorDepth < 4) return label;
  const colors = { HIGH: "31", REVIEW: colorDepth >= 8 ? "38;5;208" : "33", OK: "32", MATCH: "32", UNKNOWN: "90", INFO: "90",
    FOUND: "32", "NOT FOUND": "31", "N/A": "90" };
  return `\x1b[1;${colors[priority]}m${label}\x1b[0m`;
}

function wrap(text: string, width: number) {
  const lines: string[] = [];
  for (const word of text.split(" ")) {
    const last = lines.length - 1;
    if (last < 0 || lines[last].length + word.length + 1 > width) lines.push(word);
    else lines[last] += " " + word;
  }
  return lines;
}

export function renderAssessments(assessments: Assessment[], explain = false, depth = 1, columns = 80) {
  const lines = ["Privacy law assessment", "  Applicability · Unverified for all selected regions",
    "  Same visit for all checks. A disclosure match cannot establish compliance."];
  for (const { law, results, code } of assessments) {
    const width = Math.max(...results.map(row => row.rule.title.length));
    const refWidth = Math.max(...results.map(row => row.rule.reference.length));
    const narrow = columns < width + refWidth + 18;
    const links = [...new Set(results.flatMap(({ rule }) => rule.relatedLaw ? [rule.url, rule.relatedLaw.url] : [rule.url]))];
    lines.push("", "  " + code + " · " + law.region + " · " + law.name);
    if (explain) lines.push("  Reference version · " + law.effective + " · Reviewed " + law.reviewed);
    if (!narrow) lines.push("  " + "Requirement".padEnd(width) + "  " + "Reference".padEnd(refWidth) + "  Status");
    for (const { rule, status, reason, sources } of results) {
      const label = badge(status, depth);
      if (narrow) lines.push("  " + rule.title, "    " + rule.reference + " " + label);
      else lines.push("  " + rule.title.padEnd(width) + "  " + rule.reference.padEnd(refWidth) + "  " + label);
      if (explain) {
        const detail = (value: string) => lines.push(...wrap(value, Math.max(columns - 4, 20)).map(line => "    " + line));
        detail("Law [" + (links.indexOf(rule.url) + 1) + "] · " + rule.guidance);
        if (rule.relatedLaw) detail("Related [" + (links.indexOf(rule.relatedLaw.url) + 1) + "] · " + rule.relatedLaw.reference);
        detail("Reason · " + reason);
        if (sources.length) detail("Source · " + sources.join(" + "));
      }
    }
    const counts = statuses.map(status => results.filter(row => row.status === status).length + " " + status.toLowerCase());
    lines.push(...wrap(counts.join(" · "), columns - 2).map(line => "  " + line));
    if (explain) {
      lines.push("  Official sources");
      links.forEach((url, i) => lines.push("    [" + (i + 1) + "] " + url));
    }
  }
  lines.push("", "  NOT FOUND covers the inspected text only. UNKNOWN means insufficient evidence.");
  if (!explain) lines.push("  Add --explain for reasons, sources and legal references.");
  return lines;
}

// Measure only the fixed English labels. Add ANSI escapes after padding.
function comparisonTable(rows: ComparisonRow[], depth: number, columns: number) {
  if (!rows.length) return [];
  const lines: string[] = [];
  const fieldWidth = Math.max("Field".length, ...rows.map(row => row.field.length));
  const formWidth = "Signup form".length;
  const signalWidth = Math.max("Signal".length, ...rows.map(row => row.signal.length + 2));
  const policyWidth = Math.min(columns - fieldWidth - formWidth - signalWidth - 8,
    Math.max("Privacy policy".length, ...rows.map(row => row.policy.length)));
  const stacked = policyWidth < "Privacy policy".length;
  const line = (field: string, form: string, policy: string, signal: string) =>
    "  " + [field.padEnd(fieldWidth), form.padEnd(formWidth), policy.padEnd(policyWidth), signal].join("  ").trimEnd();
  if (!stacked) {
    lines.push(line("Field", "Signup form", "Privacy policy", "Signal"),
      line("─".repeat(fieldWidth), "─".repeat(formWidth), "─".repeat(policyWidth), "─".repeat(signalWidth)));
  }
  for (const row of rows) {
    const field = row.field[0].toUpperCase() + row.field.slice(1);
    const signal = badge(row.signal, depth);
    if (stacked) {
      const prefix = "  " + signal + " ".repeat(signalWidth - row.signal.length);
      if (signalWidth + fieldWidth + 16 <= columns) lines.push(prefix + field + " · " + row.form);
      else {
        if (signalWidth + field.length + 4 <= columns) lines.push(prefix + field);
        else lines.push("  " + signal, "    " + field);
        lines.push("    Form   · " + row.form);
      }
      for (const part of wrap("Policy · " + row.policy, columns - 4)) lines.push("    " + part);
    } else {
      const [first, ...rest] = wrap(row.policy, policyWidth);
      lines.push(line(field, row.form, first, signal));
      for (const part of rest) lines.push(line("", "", part, ""));
    }
  }
  return lines;
}

const sensitiveFields = new Set(["email", "phone", "street address", "birth date", "coordinates",
  ...credentials.values()]);

function describePolicy(finding: PolicyFinding) {
  const { action, data, recipients, conditions } = finding;
  const details = data.join(", ") || "data unspecified";
  const target = recipients.length ? " → " + recipients.join(", ") : "";
  const qualifiers = conditions.length ? " (" + conditions.join(", ") + ")" : "";
  if (action === "Listed recipients") return `${action} · ${recipients.join(", ")} (data unspecified)${qualifiers}`;
  return `${action} · ${details}${target}${qualifiers}`;
}

export function policySignals(documents: PolicyDocument[], colorDepth: number) {
  const lines = ["Policy disclosures"];
  let high = false;
  let review = false;
  let signup = false;
  let sharing = false;
  for (const { source, findings, coverage } of documents) {
    if (!findings) {
      lines.push(`  ${badge("REVIEW", colorDepth)} ${source} · Unavailable`);
      review = true;
      continue;
    }
    const skipped = coverage?.skippedClauses ?? 0;
    if (!findings.length && !coverage?.truncated && !skipped) continue;
    lines.push(`  ${source}`);
    if (coverage?.truncated || skipped) {
      review = true;
      const detail = [coverage?.truncated && "Text truncated",
        skipped && `${skipped} long clause${skipped === 1 ? "" : "s"} skipped`].filter(Boolean);
      lines.push(`    ${badge("REVIEW", colorDepth)} Partial analysis · ${detail.join(", ")}`);
    }
    for (const finding of findings) {
      high ||= finding.priority === "HIGH";
      review ||= finding.priority === "REVIEW";
      signup ||= finding.action === "At signup";
      sharing ||= ["Sharing", "Sale", "Listed recipients"].includes(finding.action);
    }
    for (const finding of findings.slice(0, 8)) {
      lines.push(`    ${badge(finding.priority, colorDepth)} ${describePolicy(finding)}`);
    }
    if (findings.length > 8) lines.push(`    ${findings.length - 8} more matches in this document.`);
  }
  if (!signup) lines.push("  Signup collection: Unknown in the policy text");
  if (!sharing) lines.push("  Third-party sharing: Unknown");
  lines.push("  These checks identify statements in the text. Actual collection and transfers remain unverified.");
  return { high, review, lines };
}

function collectSignals(visit: Visit) {
  const high = new Set<string>();
  const review = new Set<string>();
  function flagFields(fields: string[], exposed: boolean, message: string) {
    const elevated = exposed && fields.some(field => sensitiveFields.has(field));
    if (elevated) high.add(message);
    else review.add(message);
  }

  function inspect(request: Visit["responses"][number], unanswered: boolean) {
    const { destination, body, query } = request;
    const external = destination !== visit.destination;
    const recipient = (external ? `${destination} (external)` : destination) +
      (unanswered ? " · No observed response" : "");
    if (request.partialBody) review.add(recipient + " · Request body partially inspected (nesting limit reached).");
    if (query.length) {
      const source = request.initial ? "The URL you entered" : "A request URL";
      flagFields(query, true, `${recipient} · ${source} includes possible ${query.join(", ")} data.`);
    }
    if (body.length) {
      const transport = request.plainHttp ? " over plain HTTP" : "";
      flagFields(body, external || request.plainHttp,
        `${recipient} · Request body fields suggest ${body.join(", ")}${transport}.`);
    }
    if (request.credentialHeaders.length) {
      flagFields(request.credentialHeaders, external || request.plainHttp,
        `${recipient} · Request headers suggest ${request.credentialHeaders.join(", ")}.`);
    }
    if (request.referrerQuery) {
      const fields = request.referrerQuery;
      const detail = fields.length ? ` suggesting ${fields.join(", ")}` : "";
      flagFields(fields, true, `${recipient} · A cross-site referrer included a query string${detail}.`);
    }
  }
  for (const request of visit.responses) inspect(request, false);
  for (const request of visit.unanswered ?? []) inspect(request, true);
  if (!visit.responses.length) review.add("No HTTP responses were available to inspect.");
  if (visit.incomplete) review.add(`Requests without an observed response: ${visit.incomplete}`);
  if (visit.unreadBodies) review.add(`Request bodies that could not be analyzed: ${visit.unreadBodies}`);
  if (visit.storageKeys === null) review.add("Local storage was unavailable for inspection.");
  if (visit.signup?.incomplete) review.add("The signup form check could not be completed.");
  if (visit.policyCoverage === "missing") review.add("No readable privacy policy. No eligible policy link or inline notice found. Try qc --policy-url URL.");
  if (visit.policyCoverage === "unavailable") review.add("No readable privacy policy. Policy unavailable or unrecognized. Check the original or use qc --policy-url URL.");
  if (visit.policyCoverage === "partial") review.add("Partial policy coverage. Check the original for missing disclosures.");
  if (visit.persistentCookies || visit.storageKeys) {
    const storage = [];
    if (visit.persistentCookies) storage.push("persistent cookies");
    if (visit.storageKeys) storage.push("local storage");
    review.add(`Sites can use ${storage.join(" and ")} to recognize repeat visits.`);
  }
  for (const domain of visit.externalCookieSites) {
    review.add(`${domain} (external) · The browser stored a persistent cookie for this site.`);
  }
  return { high, review };
}

export function renderVisit(visit: Visit, colorDepth = 1, columns = 80): string {
  const counts = new Map<string, number>();
  for (const { destination } of visit.responses) {
    counts.set(destination, (counts.get(destination) ?? 0) + 1);
  }
  const others = [...counts].filter(([domain]) => domain !== visit.destination)
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  const { high, review } = collectSignals(visit);
  const policies = visit.policies && policySignals(visit.policies, colorDepth);
  const comparison = visit.comparison;
  const hasHigh = high.size || policies?.high || comparison?.rows.some(row => row.signal === "HIGH");
  const hasReview = review.size || policies?.review || comparison?.rows.some(row => row.signal === "REVIEW");
  const priority = hasHigh ? "HIGH" : hasReview ? "REVIEW" : "OK";
  const lines = [
    `QUINCY  /  ${visit.destination}  ${badge(priority, colorDepth)}`,
    "Fresh browser · no clicks or form submissions on the first visit",
    "",
    "Privacy signals",
  ];
  if (!high.size && !review.size) lines.push("  No matching signals in this visit.");
  for (const message of high) lines.push(`  ${badge("HIGH", colorDepth)} ${message}`);
  for (const message of review) lines.push(`  ${badge("REVIEW", colorDepth)} ${message}`);
  if ([...visit.responses, ...(visit.unanswered ?? [])].some(request => request.query.length || request.referrerQuery)) {
    lines.push("  Query strings can appear in server logs.");
  }
  if (comparison) {
    lines.push("", "Signup form vs. privacy policy");
    if (visit.signup?.source) lines.push("  Form   · " + visit.signup.source);
    if (comparison.source) lines.push("  Policy · " + comparison.source);
    if (comparison.rows.length) lines.push("", ...comparisonTable(comparison.rows, colorDepth, columns));
    if (visit.signup?.fields?.unrecognized) lines.push("  Unrecognized controls: " + visit.signup.fields.unrecognized);
    const note = (text: string) => lines.push(...wrap(text, columns - 2).map(part => "  " + part));
    if (comparison.note) note(comparison.note);
    if (comparison.rows.length) note("Visible step only." + (comparison.rows.some(row => row.signal === "MATCH")
      ? " MATCH confirms a signup category in the policy." : ""));
  } else if (visit.signup) lines.push("", ...renderSignup(visit.signup));
  if (policies) lines.push("", ...policies.lines);
  lines.push(
    "",
    `HTTP responses by site  ·  ${visit.responses.length} total`,
    `  ${visit.destination}  ${counts.get(visit.destination) ?? 0}  (visited site)`,
  );
  for (const [domain, count] of others) lines.push(`  ${domain}  ${count}  (external)`);
  const headers = [];
  if (visit.responses.some(request => request.browser)) headers.push("browser (User-Agent)");
  if (visit.responses.some(request => request.language)) headers.push("language (Accept-Language)");
  if (headers.length) lines.push(`  Request headers observed: ${headers.join(", ")}`);
  lines.push("  Sites may also see your IP address and the time of the visit.");
  lines.push(
    "",
    "Browser storage",
    `  Cookies: ${visit.persistentCookies} persistent, ${visit.sessionCookies} session`,
    `  Local storage keys on the page: ${visit.storageKeys ?? "unavailable"}`,
  );
  lines.push(
    "",
    `Visible input categories: ${visit.inputs.join(", ") || "none recognized"}  (first visit)`,
  );
  if (visit.inputs.length) lines.push("  A visible field alone does not show that its contents were sent.");
  if (visit.jurisdiction) lines.push("", ...renderJurisdiction(visit.jurisdiction));
  if (visit.assessments?.length) lines.push("", ...renderAssessments(visit.assessments, visit.explain, colorDepth, columns));
  if (visit.source) lines.push("", ...renderSource(visit.source));
  if (visit.source === null) lines.push("", "Source and licensing", "  Page notices unavailable.");
  lines.push("", "Field names are clues. Server retention and activity after interaction are unknown.");
  return lines.join("\n");
}
