import type { Browser, Page } from "playwright-core";
import { analyzeJurisdiction, type DocumentKind, type JurisdictionInfo } from "./jurisdiction.ts";
import { linkedUrl, withLinkedPage } from "./linked-page.ts";
import { analyzeDocument, policyTextLimit, registrationHeading, type PolicyDocument, type SignupRules } from "./policy.ts";
import { extractEvidence, type Evidence, type EvidenceSource } from "./compliance/evidence.ts";

export interface PolicyLink {
  kind: DocumentKind;
  url: URL;
}

interface Link {
  label: string;
  rel: string;
  href: string;
}

// Recognize conventional public paths only when the site actually links to them.
function documentKind(path: string): DocumentKind | undefined {
  if (/^\/(?:legal\/)?(?:terms(?:[-/](?:of[-/])?(?:service|use)|-and-conditions)?|tos)\/?$/i.test(path)) return "Terms of service";
  if (/^\/(?:[a-z]{2}(?:-[a-z]{2})?\/)?(?:(?:legal|trust|policy|policies|helper)\/)?privacy(?:[-/](?:privacy[-/])?(?:policy|notice|statement|websites?))?(?:\.html?|\.do)?\/?$/i.test(path) ||
      /^\/policy\/privacyPolicy\/[a-z][a-z0-9-]{0,40}PrivacyPolicy\/?$/i.test(path)) return "Privacy policy";
  if (/^\/(?:legal|policies)\/?$/i.test(path)) return "Policy directory";
  return undefined;
}

export function policySource(url: URL) {
  return documentKind(url.pathname) && !/^\/policy\/privacyPolicy\//i.test(url.pathname) &&
    /^[a-z0-9.-]+$/i.test(url.hostname) ? url.origin + url.pathname : url.hostname;
}

function policyUrl(href: string, page: URL) {
  const target = URL.parse(href, page);
  if (!target) return;
  if (documentKind(target.pathname) === "Privacy policy") {
    // Strip referral keys on conventional policy routes. Other parameters
    // still have to pass the normal same-site, query-free link checks.
    target.searchParams.delete("trk");
    if (target.pathname.endsWith("/privacy.do")) target.searchParams.delete("type", "www");
  }
  return linkedUrl(target.href, page);
}

export function policyLinks(page: URL, links: Link[]) {
  const selected: PolicyLink[] = [];
  let directory: URL | undefined;
  let privacyRank = 0;
  for (const { label, rel, href } of links) {
    const name = label.trim().replace(/\s+/g, " ");
    const relations = rel.toLowerCase().split(/\s+/);
    const url = policyUrl(href, page);
    if (!url || (url.origin === page.origin && url.pathname === page.pathname) ||
        /\/(?:javascript|void)(?:[;:(]|$)/i.test(url.pathname)) continue;
    let kind = documentKind(url.pathname);
    const explicitPrivacy = relations.includes("privacy-policy") ||
      /^(?:privacy(?: policy| notice| statement)?|개인정보\s*(?:처리|보호)\s*방침)$/i.test(name);
    if (!explicitPrivacy && (kind === "Policy directory" || /^(?:legal(?: notices)?|policies|terms (?:and|&) policies)$/i.test(name))) {
      directory ??= url;
      continue;
    }
    if (relations.includes("terms-of-service") ||
        /^(?:terms(?: of (?:service|use)| (?:and|&) (?:conditions|policies))?|user agreement|(?:서비스 ?)?이용 ?약관|서비스 ?약관)$/i.test(name)) {
      kind = "Terms of service";
    } else if (explicitPrivacy) {
      kind = "Privacy policy";
    }
    if (!kind || selected.some(link => link.url.href === url.href && link.kind !== kind)) continue;
    const existing = selected.find(link => link.kind === kind);
    if (kind === "Privacy policy") {
      const canonical = documentKind(url.pathname) === kind;
      const fullLabel = explicitPrivacy && !/^privacy$/i.test(name);
      const rank = relations.includes("privacy-policy") ? 5 : fullLabel ? (canonical ? 4 : 3) : canonical ? 2 : 1;
      if (rank <= privacyRank) continue;
      privacyRank = rank;
    } else if (existing) continue;
    if (existing) existing.url = url;
    else selected.push({ kind, url });
  }
  if (directory && selected.length < 2) selected.push({ kind: "Policy directory", url: directory });
  return selected;
}

async function renderedPage(page: Page, includeText = true) {
  const current = new URL(page.url());
  const { text, links } = await page.evaluate(limit => {
    const links = [];
    for (const link of document.querySelectorAll<HTMLAnchorElement | HTMLLinkElement>('a[href], link[rel~="terms-of-service" i][href], link[rel~="privacy-policy" i][href]')) {
      const label = link.innerText?.trim() || link.getAttribute("aria-label") || link.title || "";
      if (label.length <= 100 && link.href.length <= 2048) links.push({ label, href: link.href, rel: link.rel });
    }
    return { text: limit ? (document.body?.innerText ?? "").slice(0, limit) : "", links };
  }, includeText ? policyTextLimit + 1 : 0);
  return { text, url: current, links: policyLinks(current, links) };
}

export async function readPageNotices(page: Page, assess = false) {
  const { url, text, links } = await renderedPage(page);
  const analysis = analyzeDocument(text);
  const policyPage = documentKind(url.pathname) === "Privacy policy";
  const policyText = policyPage ? text :
    await page.locator('section[aria-label="Privacy policy" i]:visible, section[aria-label="개인정보처리방침"]:visible')
      .evaluateAll((nodes, limit) => nodes.map(node => (node as HTMLElement).innerText).join("\n").slice(0, limit), policyTextLimit + 1);
  const inline = policyPage ? analysis : policyText ? analyzeDocument(policyText) : undefined;
  const evidence = assess && inline ? extractEvidence(policyText, inline) : undefined;
  return { clauses: analyzeJurisdiction(text), findings: analysis.findings, coverage: analysis.coverage, links, inline, evidence };
}

export async function signupPrivacyLink(page: Page) {
  const { links } = await renderedPage(page, false);
  return links.find(link => link.kind === "Privacy policy");
}

// A separate, cookie-free fetch keeps policy checks out of the initial visit.
// Check every redirect before sending a request, including redirects between subdomains.
export async function fetchPolicy(start: URL, request = fetch) {
  const signal = AbortSignal.timeout(6000);
  let url = start;
  for (let hop = 0; hop <= 3; hop++) {
    const response = await request(url, { credentials: "omit", redirect: "manual", signal });
    const target = response.headers.get("location");
    if (response.status >= 300 && response.status < 400 && target) {
      await response.body?.cancel();
      const redirect = URL.parse(target, url);
      // Some .do policies redirect to a fixed website edition on the same route.
      const websiteEdition = redirect && redirect.origin === url.origin && redirect.pathname === url.pathname &&
        redirect.pathname.endsWith("/privacy.do") && !redirect.username && !redirect.password &&
        redirect.search === "?type=www" && !redirect.hash;
      const next = websiteEdition ? redirect : linkedUrl(target, url);
      if (!next || next.href === url.href) return null;
      url = next;
      continue;
    }
    if (!response.ok || !response.body || !/^text\/html\b/i.test(response.headers.get("content-type") ?? "")) {
      await response.body?.cancel();
      return null;
    }
    const chunks = [];
    let size = 0;
    for await (const chunk of response.body) {
      size += chunk.byteLength;
      if (size > 2 * 1024 * 1024) return null;
      chunks.push(chunk);
    }
    const bytes = Buffer.concat(chunks);
    const charset = /\bcharset\s*=\s*["']?\s*([a-z0-9._:-]+)/i;
    const header = response.headers.get("content-type")?.match(charset)?.[1];
    const meta = bytes.toString("latin1", 0, 1024).match(/<meta\b[^>]*\bcharset\s*=[^>]*>/i)?.[0].match(charset)?.[1];
    const bom = bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf ? "utf-8" :
      bytes[0] === 0xff && bytes[1] === 0xfe ? "utf-16le" :
      bytes[0] === 0xfe && bytes[1] === 0xff ? "utf-16be" : undefined;
    try {
      return { url, html: new TextDecoder(bom ?? header ?? meta, { fatal: true }).decode(bytes) };
    } catch {
      return null;
    }
  }
  return null;
}

const collectionTitle = /^(?:what (?:personal )?(?:information|data) do we collect|(?:personal )?(?:information|data) (?:we collect|you provide)(?: (?:at (?:sign[- ]?up|registration)|when you (?:sign up|register)))?|(?:sign[- ]?up|registration) (?:information|data)|(?:회원\s*가입\s*시\s*)?수집하는\s*개인정보(?:\s*항목)?|어떤 정보를 수집하나요)[?？:]?$/i;

// Parse in an inert template. Resolve embedded styles only in the offline,
// script-disabled page, isolated from other documents by a shadow root.
async function staticPage(page: Page, url: URL, lookForSection: boolean) {
  const doc = await fetchPolicy(url);
  if (!doc) return null;
  const { text, links, base, scripted, collapsed, embedded } = await page.evaluate(({ html, title, limit, lookForSection, heading }) => {
    const template = document.createElement("template");
    template.innerHTML = html.replace(/\s+/g, " ");
    const content = template.content;
    const base = content.querySelector("base[href]")?.getAttribute("href");
    const scripted = !!content.querySelector("script");
    for (const element of content.querySelectorAll("script, noscript, [hidden], [aria-hidden=true], base, meta, iframe, object, embed, img, audio, video, link[rel~=stylesheet]")) {
      element.remove();
    }
    if (content.querySelector("style,[style]")) {
      const host = document.createElement("div");
      const root = host.attachShadow({ mode: "closed" });
      document.body.append(host);
      try {
        root.append(content);
        const hidden = Array.from(root.querySelectorAll("*")).filter(element => {
          const style = getComputedStyle(element);
          return style.display === "none" || style.visibility === "hidden" || style.visibility === "collapse";
        });
        for (const element of hidden) {
          if (!element.matches("link")) element.remove();
        }
        while (root.firstChild) content.append(root.firstChild);
      } finally {
        host.remove();
      }
    }
    for (const style of content.querySelectorAll("style")) style.remove();
    const collapsed = !!content.querySelector('[aria-expanded="false"]') &&
      Array.from(content.querySelectorAll('h1,h2,h3,h4,h5,h6,[role=heading],[aria-expanded="false"]'))
        .some(node => title.test(node.textContent?.trim() ?? ""));
    // Match the tab-separated rows produced by innerText in the rendered browser.
    for (const row of content.querySelectorAll("tr")) {
      // Preserve independent heading/list pairs nested inside a single cell.
      // Flattening a multi-purpose cell would attach every field to signup.
      const labels = Array.from(row.querySelectorAll("dt, strong, h3, h4, h5, h6"));
      if (labels.some(label => heading.test(label.textContent?.trim() ?? ""))) {
        for (const el of [...labels, ...row.cells]) {
          el.before("\n");
          el.after("\n");
        }
        continue;
      }
      const cells = Array.from(row.cells, cell => cell.textContent?.trim() ?? "");
      row.replaceWith("\n" + cells.join("\t") + "\n");
    }
    for (const element of content.querySelectorAll("p, br, li, dt, dd, div, section, summary, details, h1, h2, h3, h4, h5, h6")) {
      element.after("\n");
    }
    const links = Array.from(content.querySelectorAll('a[href], link[rel~="terms-of-service" i][href], link[rel~="privacy-policy" i][href]'), link => ({
      href: link.getAttribute("href") ?? "", rel: link.getAttribute("rel") ?? "",
      label: link.textContent?.trim() || link.getAttribute("aria-label") || link.getAttribute("title") || "",
    }));
    // Some legal pages contain full terms and a separate policy under peer
    // headings. Never treat a navigation entry as the start of a disclosure.
    let embedded = "";
    const headings = lookForSection ? Array.from(content.querySelectorAll("h1,h2,h3,h4,h5,h6"))
      .filter(h => !h.closest("nav,footer,header,a,[role=navigation]")) : [];
    const start = headings.findIndex(h => /^(?:privacy (?:policy|notice)|개인정보\s*처리방침)$/i.test(h.textContent?.trim() ?? ""));
    if (start >= 0) {
      const heading = headings[start];
      const end = headings.slice(start + 1).find(h => h.tagName <= heading.tagName);
      const range = document.createRange();
      range.selectNodeContents(content);
      range.setStartAfter(heading);
      if (end) range.setEndBefore(end);
      const section = range.cloneContents();
      for (const el of section.querySelectorAll("nav,footer,[role=navigation]")) el.remove();
      embedded = (section.textContent ?? "").trim().slice(0, limit);
    }
    return { text: (content.textContent ?? "").trim().slice(0, limit), links, base, scripted, collapsed, embedded };
  }, { html: doc.html, title: collectionTitle, limit: policyTextLimit + 1, lookForSection, heading: registrationHeading });
  const baseUrl = URL.parse(base ?? "", doc.url) ?? doc.url;
  const resolved = links.map(link => ({ ...link, href: URL.parse(link.href, baseUrl)?.href ?? "" }));
  return { text, url: doc.url, links: policyLinks(doc.url, resolved), scripted, collapsed, embedded };
}

// Only in the isolated GET-only policy session. A generic "Highlights" button
// is meaningful only under a collection heading, never in a form or dialog.
async function expandCollection(page: Page) {
  const expansion = await page.evaluateHandle(title => {
    const control = ':is(button,div[role=button],span[role=button])[aria-expanded="false"],details:not([open]) > summary';
    const headings = 'h1,h2,h3,h4,h5,h6,[role=heading]';
    let collection = false;
    for (const el of document.querySelectorAll<HTMLElement>(headings + "," + control)) {
      if (!(el instanceof HTMLElement) || el.isContentEditable ||
          el.closest('nav,header,footer,form,a,label,dialog,[role=dialog],[role=alertdialog],[role=link],[role=form],[hidden],[inert],[aria-hidden=true]')) continue;
      const label = el.innerText.trim().replace(/\s+/g, " ");
      if (!el.matches(control)) {
        if (!el.querySelector(control)) collection = title.test(label);
        continue;
      }
      const relevant = title.test(label) || (collection && /^(?:highlights|key points|주요 내용|핵심 내용)$/i.test(label));
      collection = false;
      if (!relevant || !el.getClientRects().length || getComputedStyle(el).visibility !== "visible" ||
          el.matches(':disabled,[aria-disabled=true],[aria-pressed],[aria-checked],[aria-haspopup],[form],[formaction],[popovertarget]') ||
          el.querySelector("a,button,input,select,textarea") ||
          (el.ariaLabel && el.ariaLabel.trim() !== label)) continue;
      const details = el.tagName === "SUMMARY" && el.parentElement instanceof HTMLDetailsElement ? el.parentElement : null;
      const id = el.getAttribute("aria-controls");
      const panel = details ?? (id ? document.getElementById(id) : (el.closest(headings) ?? el).nextElementSibling);
      const before = panel instanceof HTMLElement && panel.getClientRects().length ? panel.innerText : "";
      if (details) details.open = true;
      else el.click();
      return { el, details, id, panel, before };
    }
    return null;
  }, collectionTitle);
  try {
    if (!await expansion.evaluate(state => !!state)) return false;
    return await page.waitForFunction(state => {
      if (!state) return false;
      const { el, details, id, before } = state;
      const panel = id ? document.getElementById(id) : state.panel;
      return (details ? details.open : el.getAttribute("aria-expanded") === "true") &&
        panel instanceof HTMLElement && panel.getClientRects().length > 0 &&
        getComputedStyle(panel).visibility === "visible" && !!panel.innerText.trim() && panel.innerText !== before;
    }, expansion, { timeout: 1200 }).then(() => true, () => false);
  } finally {
    await expansion.dispose();
  }
}

async function renderPolicy(browser: Browser, url: URL, scriptOrigins: ReadonlySet<string>, kind: DocumentKind, shell: boolean) {
  return withLinkedPage(browser, url, scriptOrigins, "policy", async page => {
    await page.waitForFunction(waitForPolicy => {
      const body = document.body?.innerText ?? "";
      // A navigation panel can mention personal data well before the policy
      // has hydrated. Read small documents at the bounded timeout below.
      return waitForPolicy ? body.trim().length >= 1200 && /\b(?:we (?:may )?(?:collect|use|retain|keep|store|process)|your personal (?:information|data))\b|개인정보.{0,15}(?:수집|이용|처리 목적)/i.test(body)
        : body.trim().length > 500;
    }, shell && kind === "Privacy policy", { timeout: 2500 }).catch(() => {});
    const expanded = kind === "Privacy policy" && await expandCollection(page);
    const result = await renderedPage(page);
    // The document request itself is locked to the original URL. Some
    // privacy apps select a language with history.replaceState afterwards.
    const current = result.url;
    const localized = kind === "Privacy policy" && /^\/(?:policies\/?)?$/.test(url.pathname) &&
      /^\/(?:policies|privacy)\/[a-z]{2}(?:-[a-z]{2})?\/?$/i.test(current.pathname) && !current.search && !current.hash;
    if (current.origin !== url.origin || current.username || current.password ||
        (!localized && (current.pathname !== url.pathname || current.search !== url.search)) || !result.text.trim()) return null;
    return { ...result, expanded };
  });
}

type CheckedDocument = JurisdictionInfo["linked"][number] & PolicyDocument & {
  rules?: SignupRules;
  expanded?: boolean;
  evidence?: Evidence;
  overviewOnly?: boolean;
};

function embeddedPolicy(text: string, source: string, assess: boolean): CheckedDocument {
  const analysis = analyzeDocument(text);
  return { kind: "Privacy policy", source, ...analysis, clauses: analyzeJurisdiction(text),
    evidence: assess ? extractEvidence(text, analysis) : undefined };
}

// Combine only the linked privacy-policy chain. Keep each disclosure's
// original source in the document report and preserve conflicting rules.
export function comparisonPolicy(documents: CheckedDocument[]) {
  const readable = documents.filter(doc => !doc.overviewOnly && doc.kind === "Privacy policy" && doc.findings && doc.rules);
  if (!readable.length) return;
  const rules: SignupRules = { required: [], optional: [], excluded: [] };
  for (const key of ["required", "optional", "excluded"] as const) {
    rules[key] = [...new Set(readable.flatMap(doc => doc.rules![key]))];
  }
  return {
    source: [...new Set(readable.map(doc => doc.source))].join(" + "),
    findings: readable.flatMap(doc => doc.findings!),
    rules,
  };
}

// A policy linked from signup takes precedence. Only try a different home
// policy if the signup chain failed. Never request the same detail twice.
export async function checkVisitPolicies(browser: Browser, home: PolicyLink[], signup: PolicyLink | undefined,
  scriptOrigins: ReadonlySet<string>, assess: boolean) {
  const roots = signup ? [signup, ...home.filter(link =>
    link.kind !== "Privacy policy" && link.url.href !== signup.url.href)] : home;
  const fallback = signup && home.find(link => link.kind === "Privacy policy");
  const documents = await inspectLinks(browser, roots, scriptOrigins, assess, fallback);
  const linked = documents.filter(doc => !doc.overviewOnly);
  const disclosures: EvidenceSource[] = documents.filter(doc => doc.kind === "Privacy policy" &&
    (!doc.overviewOnly || doc.evidence?.matches.size || doc.evidence?.partial))
    .map(doc => ({ scope: "policy", source: doc.source, evidence: doc.evidence }));
  return { linked, disclosures };
}

export async function checkTerms(browser: Browser, links: PolicyLink[], scriptOrigins: ReadonlySet<string> = new Set(),
  assess = false) {
  return (await checkVisitPolicies(browser, links, undefined, scriptOrigins, assess)).linked;
}

async function inspectLinks(browser: Browser, links: PolicyLink[], scriptOrigins: ReadonlySet<string>,
  assess: boolean, fallback?: PolicyLink): Promise<CheckedDocument[]> {
  if (!links.length) return [];
  const page = await browser.newPage({ javaScriptEnabled: false, serviceWorkers: "block", offline: true }).catch(() => null);
  if (!page) return links.map(({ kind, url }) => ({ kind, source: policySource(url), clauses: null, findings: null }));
  try {
    await page.route("**/*", route => route.abort());
    const requested = new Set<string>();
    const inspect = async ({ kind, url }: PolicyLink, follow: boolean): Promise<CheckedDocument[]> => {
      if (requested.has(url.href)) return [];
      requested.add(url.href);
      let source = policySource(url);
      try {
        const missingPolicy = kind !== "Privacy policy" && !links.some(root => root.kind === "Privacy policy");
        const doc = await staticPage(page, url, missingPolicy);
        if (!doc) return [{ kind, source, clauses: null, findings: null }];
        source = policySource(doc.url);
        const directory = kind === "Policy directory";
        const nextLinks = (candidates: PolicyLink[]) => !follow ? [] : candidates.filter(link =>
          link.kind !== "Policy directory" && (directory || link.kind === kind || (missingPolicy && link.kind === "Privacy policy")) &&
          !(link.kind === "Privacy policy" && doc.embedded) &&
          (directory || documentKind(link.url.pathname) === link.kind) &&
          link.url.pathname.replace(/\/$/, "") !== doc.url.pathname.replace(/\/$/, "") &&
          !links.some(root => root.url.href === link.url.href || (directory && root.kind === link.kind)));
        let next = nextLinks(doc.links);
        let clauses = analyzeJurisdiction(doc.text);
        const initial = analyzeDocument(doc.text);
        let { findings, rules, coverage } = initial;
        const inspectPolicy = assess && kind === "Privacy policy";
        let evidence = inspectPolicy ? extractEvidence(doc.text, initial) : undefined;
        let expanded = false;
        const shell = !next.length && !clauses.laws.length && !clauses.courts.length &&
          (doc.text.length < 500 || (kind === "Privacy policy" && !findings.length &&
            !/\b(?:your personal (?:data|information)|we (?:may )?(?:process|collect|retain|keep|store|use))\b|개인정보.{0,15}(?:수집|처리 목적|이용)/i.test(doc.text)));
        if (doc.scripted && (shell || (kind === "Privacy policy" && doc.collapsed))) {
          const rendered = await renderPolicy(browser, doc.url, scriptOrigins, kind, shell).catch(() => null);
          if (rendered) {
            expanded = rendered.expanded;
            const jurisdiction = analyzeJurisdiction(rendered.text);
            if (jurisdiction.laws.length || jurisdiction.courts.length) clauses = jurisdiction;
            const visible = analyzeDocument(rendered.text);
            if (inspectPolicy) evidence = extractEvidence(rendered.text, visible);
            if (visible.findings.length || visible.rules.excluded.length) ({ findings, rules, coverage } = visible);
            else if (visible.coverage.truncated || visible.coverage.skippedClauses) coverage = visible.coverage;
            if (!next.length) next = nextLinks(rendered.links);
          } else if (shell && !findings.length) return [{ kind, source, clauses: null, findings: null }];
        }
        if (evidence && doc.collapsed && !expanded) evidence.partial = true;
        const report = { kind, source, clauses, findings, rules, coverage, expanded, evidence };
        if (kind === "Terms of service" && (clauses.laws.length || clauses.courts.length)) {
          next = next.filter(link => link.kind === "Privacy policy");
        }
        const sections = doc.embedded ? [embeddedPolicy(doc.embedded, source, assess)] : [];
        if (next.length) {
          const children = await Promise.all(next.map(link => inspect(link, false)));
          // A navigation overview may contain regulatory disclosures, but enabling
          // a checklist must never change the documents used for signup comparison.
          const overviewOnly = !clauses.laws.length && !clauses.courts.length && !findings.length &&
            !rules.excluded.length && !coverage.truncated && !coverage.skippedClauses;
          return [{ ...report, overviewOnly }, ...sections, ...children.flat()];
        }
        return [report, ...sections];
      } catch {
        // A failed policy read must not invalidate the first visit or the other document.
        return [{ kind, source, clauses: null, findings: null }];
      }
    };
    const documents = (await Promise.all(links.map(link => inspect(link, true)))).flat();
    if (fallback && !comparisonPolicy(documents)) documents.push(...await inspect(fallback, true));
    return documents;
  } finally {
    await page.close();
  }
}
