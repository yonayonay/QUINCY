import type { Page } from "playwright-core";

interface Notice {
  kind: "text" | "link" | "license" | "repository" | "projectLicense";
  text: string;
  href?: string;
}

// Extract notices from the rendered document without following links or reading form values.
export async function readNotices(page: Page): Promise<Notice[]> {
  return page.evaluate(() => {
    const notices: Notice[] = [];
    for (const line of (document.body?.innerText ?? "").split("\n")) {
      if (/licen[cs]|released under|open[- ]source|closed[- ]source|오픈\s*소스|라이[선센]스/i.test(line)) {
        notices.push({ kind: "text", text: line.slice(0, 500) });
      }
    }
    for (const link of document.querySelectorAll<HTMLAnchorElement | HTMLLinkElement>("a[href], link[href]")) {
      const text = [link.innerText, link.title, link.getAttribute("aria-label"), link.querySelector("img")?.alt]
        .filter(Boolean).join(" ").trim().slice(0, 240);
      const property = link.getAttribute("itemprop") || link.getAttribute("property");
      if (link.rel?.toLowerCase().split(/\s+/).includes("license") || property === "license") {
        notices.push({ kind: "license", text, href: link.href });
      } else if (property === "codeRepository") {
        notices.push({ kind: "repository", text, href: link.href });
      } else if (/source|github|gitlab|codeberg|bitbucket|소스\s*코드/i.test(text) ||
                 /\/LICENSE(?:\.\w+)?(?:[?#]|$)/i.test(link.href)) {
        notices.push({ kind: "link", text, href: link.href });
      }
    }
    for (const meta of document.querySelectorAll<HTMLMetaElement>('meta[name="license" i], meta[name="dc.license" i]')) {
      notices.push({ kind: "license", text: meta.content, href: meta.content });
    }
    for (const script of document.querySelectorAll('script[type="application/ld+json"]')) {
      const json = script.textContent;
      if (!json || json.length > 256 * 1024) continue;
      try {
        const data = JSON.parse(json);
        const records = Array.isArray(data) ? data : data?.["@graph"] ?? [data];
        if (!Array.isArray(records)) continue;
        for (const record of records) {
          const type = record?.["@type"];
          const software = ["SoftwareSourceCode", "SoftwareApplication", "WebApplication"].includes(type);
          const repository = record?.codeRepository?.["@id"] ?? record?.codeRepository;
          if (software && typeof repository === "string") {
            notices.push({ kind: "repository", text: "", href: repository });
          }
          const license = record?.license?.["@id"] ?? record?.license;
          if (typeof license === "string" && (software || type === "WebPage" || type === "WebSite")) {
            notices.push({ kind: software ? "projectLicense" : "license", text: license, href: license });
          }
        }
      } catch {
        // An invalid structured-data block should not hide the other notices.
      }
    }
    return notices;
  });
}

const licensePatterns: [RegExp, string][] = [
  [/\bMIT\b/i, "MIT"],
  [/\bApache(?: Software)?(?: License)?[ ,v.-]*(?:version )?2(?:\.0)?\b/i, "Apache-2.0"],
  [/\b(?:BSD[- ]3[- ]Clause|3[- ]Clause BSD)\b/i, "BSD-3-Clause"],
  [/\b(?:BSD[- ]2[- ]Clause|2[- ]Clause BSD)\b/i, "BSD-2-Clause"],
  [/\b(?:MPL|Mozilla Public License)[ v.-]*2(?:\.0)?\b/i, "MPL-2.0"],
  [/\bISC\b/i, "ISC"],
];

// Keep the scope of the original notice, but only match current, affirmative
// license names. In particular, "or" may join two valid licenses.
function currentLicenseText(text: string) {
  return text.replace(/\b(?:changed|switched|moved|relicensed) from .{1,100}? to /gi, "")
    .replace(/\b(?:formerly|previously)\b.*?(?=\b(?:now|currently|today)\b|$)/gi, "")
    .replace(/\b(?:not(?! only\b)|no longer|never|rather than|except|instead of)\b.*?(?=\bbut\b|,\s*now\b|$)/gi, "")
    .replace(/\S+\s*라이선스(?:가|는|를)?\s*(?:아닌|아니라|아닙니다|(?:사용|적용|채택)하지\s*않|따르지\s*않)/g, "");
}

function licenseNames(text: string, url: URL | null): string[] {
  const affirmative = currentLicenseText(text);
  if (text !== affirmative) url = null;
  const host = url?.hostname.replace(/^www\./, "");
  const path = url?.pathname ?? "";
  const cc = host === "creativecommons.org" && path.match(/^\/licenses\/(by(?:-[a-z]+)*)\/(\d\.\d)(?:\/|$)/i);
  if (cc) return [`CC ${cc[1].toUpperCase()} ${cc[2]}`];
  if (host === "creativecommons.org" && path.startsWith("/publicdomain/zero/1.0/")) return ["CC0-1.0"];
  if (host === "apache.org" && path.startsWith("/licenses/LICENSE-2.0")) return ["Apache-2.0"];
  if (host === "spdx.org" && /^\/licenses\/[a-z\d.+-]+\.html$/i.test(path)) {
    return [path.slice("/licenses/".length, -5)];
  }
  const label = (host === "opensource.org" || host === "gnu.org" ? path : affirmative)
    .replace(/GNU Affero General Public License/i, "AGPL")
    .replace(/GNU Lesser General Public License/i, "LGPL")
    .replace(/GNU General Public License/i, "GPL");
  const names = licensePatterns.filter(([pattern]) => pattern.test(label)).map(([, name]) => name);
  const gpl = label.match(/\b(A?GPL|LGPL)[ ,.-]*(?:version |v)?(\d(?:\.\d)?)(-only|-or-later|\+)?/i);
  if (gpl) {
    const version = gpl[2].includes(".") ? gpl[2] : gpl[2] + ".0";
    names.push(`${gpl[1].toUpperCase()}-${version}${gpl[3] ?? ""}`);
  }
  const by = label.match(/\bCC[ -]BY((?:-[A-Z]+)*)[ -](\d\.\d)\b/i);
  if (by) names.push(`CC BY${by[1].toUpperCase()} ${by[2]}`);
  return names;
}

const siteCode = /\b(?:(?:web)?site(?:'s)? (?:source|code)|source (?:code )?(?:for|of) (?:this|the) (?:web)?site)\b|(?:웹)?사이트의?\s*(?:소스|코드)/i;
const sourceLabel = /\b(?:source(?: code)?|view on github|github|gitlab|bitbucket|codeberg)\b|소스\s*코드/i;
const codeNotice = /^(?:source )?code (?:is )?(?:licen[cs]ed|released)|^소스\s*코드/i;
const contentNotice = /\b(?:content|docs?|documentation|images|articles|photos)\b|콘텐츠|문서/i;
const openStatement = /\b(?:this|our|the) (?:web)?site(?:'s (?:source )?code)? is (?:an? )?open[- ]source\b|(?:이|본)\s*(?:웹)?사이트[는가]\s*오픈\s*소스입니다/i;
const closedStatement = /\b(?:this|our|the) (?:web)?site is (?:closed[- ]source|not open[- ]source)\b/i;

// Keep only conventional public repository roots. Drop credentials, queries and fragments.
function repositoryLink(url: URL): string | undefined {
  const host = url.hostname.replace(/^www\./, "");
  if (!["github.com", "gitlab.com", "codeberg.org", "bitbucket.org"].includes(host) || url.port) return;
  const match = url.pathname.match(/^\/([\w-]+)\/([\w.-]+)(?:\/(?:-\/)?(?:blob\/[^/]+\/)?LICENSE(?:\.\w+)?)?\/?$/i);
  if (!match || /^(topics|orgs|users|collections|marketplace|sponsors|settings|features|explore)$/i.test(match[1])) return;
  const name = match[2].replace(/\.git$/, "");
  if (!name || name === "." || name === "..") return;
  return `https://${host}/${match[1]}/${name}`;
}

export function analyzeNotices(notices: Notice[]) {
  const code = new Set<string>();
  const content = new Set<string>();
  const project = new Set<string>();
  const sources = new Set<string>();
  const projects = new Set<string>();
  const declarations = new Set<string>();
  for (const { kind, text, href } of notices) {
    const url = href ? URL.parse(href) : null;
    if (url && (!/^https?:$/.test(url.protocol) || url.username || url.password)) continue;
    if (url && (kind === "link" || kind === "repository" || kind === "license")) {
      const repo = repositoryLink(url);
      const licenseFile = /\/LICENSE(?:\.\w+)?$/i.test(url.pathname);
      if (repo && (kind === "repository" || sourceLabel.test(text) || licenseFile)) {
        if (siteCode.test(text)) sources.add(repo);
        else projects.add(repo);
        if (licenseFile) {
          for (const name of licenseNames(text, url)) project.add(name);
          continue;
        }
      }
    }
    if (kind === "link" || kind === "repository") continue;
    if (kind !== "text") {
      const names = licenseNames(text, url);
      const target = kind === "projectLicense" ? project : content;
      for (const name of names) target.add(name);
      if (!names.length) target.add("Notice found (license unidentified)");
      continue;
    }
    // Footers often put two licenses on one line, e.g. "Code licensed MIT, docs CC BY 3.0".
    const clauses = text.trim().split(/\s*[|;·]\s*|[.!]\s+|,?\s+(?:and )?(?=(?:docs?|documentation|content|images|문서)(?:\s|$))/i);
    for (const clause of clauses) {
      if (openStatement.test(clause)) declarations.add("Open source");
      if (closedStatement.test(clause)) declarations.add("Closed source");
      const names = licenseNames(clause, null);
      if (contentNotice.test(clause)) {
        for (const name of names) content.add(name);
      } else if (siteCode.test(clause) || codeNotice.test(clause) || openStatement.test(clause)) {
        for (const name of names) code.add(name);
      } else if (/^(?:licen[cs]e\b|SPDX-License-Identifier\b)|^\S+ licen[cs]ed?\.?$/i.test(clause)) {
        for (const name of names) project.add(name);
      }
    }
  }
  for (const source of sources) projects.delete(source);
  for (const name of code) project.delete(name);
  return {
    declarations: [...declarations], code: [...code], content: [...content],
    project: [...project], sources: [...sources], projects: [...projects],
  };
}

export type SourceInfo = ReturnType<typeof analyzeNotices> & { github?: string };

export async function checkRepository(info: SourceInfo, request = fetch): Promise<string> {
  const candidates = info.sources.length ? info.sources : info.projects;
  if (candidates.length !== 1) return "Skipped (requires one unambiguous repository link)";
  const match = candidates[0].match(/^https:\/\/github\.com\/([\w-]+\/[\w.-]+)$/);
  if (!match) return "Skipped (requires a GitHub repository)";
  const slug = match[1];
  try {
    const response = await request(`https://api.github.com/repos/${slug}`, {
      redirect: "error", credentials: "omit", signal: AbortSignal.timeout(5000),
    });
    if (!response.ok) return `Unavailable (HTTP ${response.status})`;
    const data = await response.json();
    if (data.private !== false || data.full_name?.toLowerCase() !== slug.toLowerCase()) return "Unverified";
    const id = data.license?.spdx_id;
    const license = typeof id === "string" && /^[\w.+-]{1,80}$/.test(id) &&
      id !== "NOASSERTION" && id !== "NONE" ? id : "unidentified";
    return `${slug} is public · repository license: ${license}`;
  } catch {
    return "Unavailable (could not read repository metadata)";
  }
}

export function renderSource(info: SourceInfo): string[] {
  const lines = ["Source and licensing"];
  let status = "Unknown (no explicit statement found)";
  if (info.sources.length) status = "Site source linked (open-source status unverified)";
  if (info.declarations.length === 1) status = info.declarations[0] + " (site statement)";
  if (info.declarations.length > 1) status = "Unknown (conflicting statements)";
  lines.push(`  Website implementation: ${status}`);
  lines.push(`  Code license: ${info.code.join(", ") || "Unidentified on this page"}`);
  for (const link of info.sources.slice(0, 3)) lines.push(`  Site source link: ${link}`);
  for (const link of info.projects.slice(0, 3)) lines.push(`  Linked project (scope unverified): ${link}`);
  if (info.project.length) lines.push(`  Other license notices: ${info.project.join(", ")}`);
  if (info.content.length) lines.push(`  Page content license: ${info.content.join(", ")}`);
  if (info.github) lines.push(`  GitHub: ${info.github}`);
  return lines;
}
