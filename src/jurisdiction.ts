// Only print recognized place names. Text near a match can include personal data.
function placeNames() {
  const names = [
    "United States of America", "USA", "US", "UK", "Republic of Korea", "Republic of Ireland",
    "England and Wales", "England", "Wales", "Scotland", "Northern Ireland", "Hong Kong",
    "Alabama", "Alaska", "Arizona", "Arkansas", "California", "Colorado", "Connecticut", "Delaware",
    "Florida", "Georgia", "Hawaii", "Idaho", "Illinois", "Indiana", "Iowa", "Kansas", "Kentucky",
    "Louisiana", "Maine", "Maryland", "Massachusetts", "Michigan", "Minnesota", "Mississippi",
    "Missouri", "Montana", "Nebraska", "Nevada", "New Hampshire", "New Jersey", "New Mexico",
    "New York", "North Carolina", "North Dakota", "Ohio", "Oklahoma", "Oregon", "Pennsylvania",
    "Rhode Island", "South Carolina", "South Dakota", "Tennessee", "Texas", "Utah", "Vermont",
    "Virginia", "Washington", "West Virginia", "Wisconsin", "Wyoming", "District of Columbia",
    "Alberta", "British Columbia", "Manitoba", "New Brunswick", "Newfoundland and Labrador",
    "Nova Scotia", "Ontario", "Prince Edward Island", "Quebec", "Québec", "Saskatchewan",
    "New South Wales", "Victoria", "Amsterdam", "Berlin", "Dublin", "London", "Los Angeles",
    "New York City", "Paris", "San Francisco", "San Mateo", "Santa Clara", "Seattle", "Seoul",
    "Sydney", "Tokyo", "Toronto", "Vancouver", "Wilmington", "Zurich",
  ];
  const regions = new Intl.DisplayNames("en", { type: "region", fallback: "none" });
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (const first of letters) {
    for (const second of letters) {
      const name = regions.of(first + second);
      if (name && name !== "Unknown Region") names.push(name);
    }
  }
  return [...new Set(names)].sort((a, b) => b.length - a.length)
    .map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("|");
}

const names = placeNames();
const place = new RegExp(String.raw`^(?:the )?(?:(?:state|province|commonwealth|city and county|county|city) of )?((?:(?:Northern|Southern|Eastern|Western|Central) District of )?(?:${names})(?: County)?)(?=$|[\s,.;:()])`, "iu");
const lawFirst = new RegExp(String.raw`\b(${names}) laws? (?:will |shall )?governs?\b`, "giu");
const governed = /\b(?:governed by(?: and (?:construed|interpreted) (?:under|in accordance with))?|governed and (?:construed|interpreted) in accordance with|governing law\s*[:–-])\s*$/i;
const court = /\bcourts? (?:located |sitting |based )?(?:in|of|for) |\b(?:exclusive jurisdiction|venue|forum)\s*[:–-]\s*/gi;
const dispute = /\b(?:jurisdiction|venue|forum|disputes?|claims?|litigation|brought|filed|sue|lawsuits?)\b/i;

function location(text: string) {
  const residence = /^(?:the |your )?country (?:of (?:your )?residence|where you live|in which you reside)\b/i.exec(text);
  if (residence) return { name: "Country of residence", rest: text.slice(residence[0].length) };
  const match = place.exec(text);
  if (!match) return;
  const rest = text.slice(match[0].length);
  const region = rest.startsWith(", ") && place.exec(rest.slice(2));
  return region ? { name: `${match[1]}, ${region[1]}`, rest: rest.slice(2 + region[0].length) }
    : { name: match[1], rest };
}

function collectLaws(line: string, laws: Set<string>) {
  for (const match of line.matchAll(lawFirst)) laws.add(match[1]);
  for (const match of line.matchAll(/\b(?:the )?(federal )?laws? of /gi)) {
    const law = location(line.slice(match.index + match[0].length));
    if (!law) continue;
    const before = line.slice(Math.max(0, match.index - 100), match.index);
    if (!governed.test(before) && !/^ (?:will |shall )?(?:governs?|apply to (?:these terms|this agreement|any claim))\b/i.test(law.rest)) continue;
    laws.add(match[1] ? `${law.name} (federal)` : law.name);
    const additional = /^ and (?:the )?laws of (.+)/i.exec(law.rest);
    const second = additional && location(additional[1]);
    if (second) laws.add(second.name);
  }
  for (const match of line.matchAll(/\b(governing law\s*[:–-]|governed by)\s*/gi)) {
    const law = location(line.slice(match.index + match[0].length));
    if (law && (/^governing/i.test(match[1]) || /^ laws?\b/i.test(law.rest))) laws.add(law.name);
  }
}

const koreanLaws = new Map([
  ["대한민국", "South Korea"], ["한국", "South Korea"], ["일본", "Japan"],
  ["미국 캘리포니아주", "California, USA"], ["미국", "United States"], ["싱가포르", "Singapore"],
]);
const koreanCourts = new Map([
  ["서울중앙지방법원", "Seoul Central District Court"], ["서울지방법원", "Seoul District Court"],
  ["수원지방법원", "Suwon District Court"], ["부산지방법원", "Busan District Court"],
  ["대한민국 법원", "Courts of South Korea"],
]);

// In Korean, the denial usually follows the name. Check each occurrence
// separately to retain an affirmative alternative in the same clause.
const rejected = /^(?:이|가|은|는|을|를|에는|에|으로)?\s*(?:아닌|아니|아님|아닙|적용(?:하지|되지)\s*않|따르지\s*않|관할(?:권)?[이가]?\s*없|관할하지\s*않)/;
function affirmed(line: string, name: string, kind: "law" | "court") {
  if (!line.includes(name)) return false;
  for (const match of line.matchAll(new RegExp(name, "g"))) {
    let tail = line.slice(match.index + name.length);
    if (kind === "law") {
      const suffix = /^(?:의)?\s*법(?:률)?(?!원)/.exec(tail);
      if (!suffix) continue;
      tail = tail.slice(suffix[0].length);
    }
    if (!rejected.test(tail)) return true;
  }
  return false;
}

export function analyzeJurisdiction(text: string) {
  const laws = new Set<string>();
  const courts = new Set<string>();
  // Keep opposing clauses independent so a rejected forum cannot erase an
  // affirmative law (or a different regional alternative) in the same sentence.
  const sentences = text.slice(0, 800_000).replace(/\bU\.S\.(?:A\.)?/g, "USA")
    .split(/[.!?;。\n]+|\b(?:but|whereas|however)\b(?=\s)|(?:,|\band)\s+(?=(?:disputes?|claims?)\b)/i);
  for (const sentence of sentences) {
    const line = sentence.replace(/\s+/g, " ").trim()
      .replace(/(?:,\s*|\s+and\s+|\s+)(?:not|rather than) (?:the )?(?:courts?|laws?)\b.*$/i, "");
    const noLaw = /\b(?:not|never) (?:be )?(?:governed|govern|apply)/i.test(line);
    const noCourt = /\b(?:(?:not|never|cannot) (?:be )?(?:submit|filed|brought|heard|have jurisdiction)|lack(?:s)? jurisdiction|(?:has|have) no jurisdiction)/i.test(line);
    if (!noLaw && /govern|laws? of /i.test(line)) collectLaws(line, laws);
    if (!noCourt && dispute.test(line)) {
      for (const match of line.matchAll(court)) {
        const forum = location(line.slice(match.index + match[0].length));
        if (forum) courts.add(forum.name);
      }
    }
    if (/준거법|약관|계약/.test(line) && /준거법|따라|적용|의하여|의해/.test(line)) {
      for (const [name, label] of koreanLaws) if (affirmed(line, name, "law")) laws.add(label);
    }
    if (/관할|소송|분쟁/.test(line)) {
      for (const [name, label] of koreanCourts) if (affirmed(line, name, "court")) courts.add(label);
    }
  }
  return { laws: [...laws], courts: [...courts] };
}

type Clauses = ReturnType<typeof analyzeJurisdiction>;
export type DocumentKind = "Terms of service" | "Privacy policy" | "Policy directory";
export interface JurisdictionInfo {
  page: Clauses | null;
  linked: { kind: DocumentKind; source: string; clauses: Clauses | null }[];
  lookup: "off" | "automatic" | "skipped";
}

export function renderJurisdiction(info: JurisdictionInfo) {
  const lines = ["Jurisdiction"];
  const sources = [{ label: "Current page", clauses: info.page },
    ...info.linked.map(doc => ({ label: `${doc.kind} · ${doc.source}`, clauses: doc.clauses }))];
  let found = false;
  for (const { label, clauses } of sources) {
    if (!clauses) {
      lines.push(`  ${label} · Unavailable`);
    } else if (clauses.laws.length || clauses.courts.length) {
      found = true;
      lines.push(`  ${label}`,
        `    Governing law: ${clauses.laws.join(" · ") || "Unknown"}`,
        `    Courts / venue: ${clauses.courts.join(" · ") || "Unknown"}`);
    } else if (label !== "Current page") {
      lines.push(`  ${label} · No recognized jurisdiction clause`);
    }
  }
  if (!found) lines.push("  Governing law: Unknown", "  Courts / venue: Unknown");
  if (info.lookup === "skipped") lines.push("  Linked documents skipped (--no-check-terms).");
  if (info.lookup === "automatic" && !info.linked.length) lines.push("  No eligible same-site document links found.");
  if (found) lines.push("  Check the original clauses for exceptions based on residence or type of dispute.");
  return lines;
}
