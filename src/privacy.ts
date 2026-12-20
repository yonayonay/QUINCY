#!/usr/bin/env node
import { createInterface } from "node:readline/promises";
import { chromium, type Browser, type BrowserContext, type Page, type Request } from "playwright-core";
import { describeTraffic, inputCategories, policySignals, renderAssessments, renderVisit, site, website, type Visit } from "./privacy-report.ts";
import { analyzeNotices, checkRepository, readNotices } from "./site-source.ts";
import { checkVisitPolicies, comparisonPolicy, readPageNotices } from "./terms.ts";
import { checkSignup, findSignup } from "./signup.ts";
import { compareSignup } from "./signup-comparison.ts";
import { assess, parseAssessmentOptions, type Jurisdiction } from "./compliance/assessment.ts";
import { policyCoverage, readFormNotices, type EvidenceSource } from "./compliance/evidence.ts";

const help = `QUINCY · Check a website before signing up

  qc                       Enter a website at the prompt
  qc --demo                Try a fictional signup page with local responses
  qc example.com           Inspect a site, its signup form and its policies
  qc --no-check-signup URL Skip the linked signup page
  qc --no-check-terms URL  Limit the visit to the supplied page
  qc --policy-url URL      Inspect a public privacy policy directly, without a home or signup visit
  qc URL --jurisdiction KR,EU,US-CA
                           Check selected privacy disclosures in one visit
  qc URL --jurisdiction EU --explain
                           Show reasons, evidence sources and official legal links
  qc --check-repo URL      Also ask GitHub for a linked project's public license

Source and license notices come from the page. The optional GitHub lookup
sends the repository owner and name to api.github.com.
Policy disclosures show stated signup collection and third-party sharing.
Signup form checks read visible field markers without entering or submitting data.
The comparison table pairs each signup field with privacy policy evidence.
Jurisdiction shows stated governing law and courts. Linked policies are
checked separately by default, with a fresh browser session if needed.
QUINCY may expand one data collection section in a linked privacy policy.
The highest review priority appears first: HIGH, REVIEW, or OK.
Use --color to force color or --no-color for plain text.

Use a public page address. A real visit contacts the site and its services.
QUINCY observes the page for three seconds after its DOM loads.`;

async function askWebsite() {
  const prompt = createInterface({ input: process.stdin, output: process.stdout });
  try {
    const answer = await prompt.question("Public website or signup URL (Enter for demo): ");
    return answer.trim() || "--demo";
  } finally {
    prompt.close();
  }
}

async function openBrowser() {
  try {
    return await chromium.launch({ channel: "chrome", chromiumSandbox: true });
  } catch {
    return chromium.launch({ chromiumSandbox: true });
  }
}

async function simulateVisit(context: BrowserContext) {
  await context.route("**/*", route => {
    if (route.request().url() === "https://shop.test/") {
      return route.fulfill({
        contentType: "text/html",
        body: `<!doctype html>
          <form aria-label="Create account">
            <label>Name <input autocomplete="name" required></label>
            <label>Email <input type="email" required></label>
            <label>Date of birth <input autocomplete="bday" type="date" required></label>
            <label>Phone (optional) <input type="tel"></label>
            <label>Username <input autocomplete="username"></label>
          </form>
          <footer>
            <section aria-label="Privacy policy">
              <p>When you create an account, we collect your name, username and email address.</p>
              <p>At registration, your date of birth is optional.</p>
              <p>With your consent, we may share precise location with advertising partners.</p>
              <p>We do not sell your personal data.</p>
            </section>
            <p>These terms are governed by the laws of British Columbia, Canada.
            The courts in Vancouver have exclusive jurisdiction over disputes.</p>
            <p>This website is open source. Website code is licensed under MIT.</p>
            <a href="https://codeberg.org/quincy-demo/store">Website source code</a>
            <a rel="license" href="https://creativecommons.org/licenses/by/4.0/">CC BY 4.0</a>
          </footer>
          <script>
            localStorage.setItem("theme", "light");
            document.cookie = "preferences=demo; Max-Age=86400; SameSite=Lax";
            fetch("https://metrics.test/event?visitor_id=demo", { mode: "no-cors" });
          </script>`,
      });
    }
    return route.fulfill({ status: 204 });
  });
}

function readBody(request: Request) {
  const bytes = request.postDataBuffer();
  if (!bytes?.length) return null;
  if (bytes.length > 256 * 1024) return undefined;
  const type = request.headers()["content-type"]?.split(";", 1)[0].trim().toLowerCase();
  if (type === "application/x-www-form-urlencoded") return new URLSearchParams(bytes.toString());
  if (type === "application/json" || type?.endsWith("+json")) {
    try {
      return JSON.parse(bytes.toString()) as unknown;
    } catch {
      return undefined;
    }
  }
  return undefined;
}

async function observe(page: Page, url: URL, scriptOrigins: Set<string>): Promise<Visit> {
  const responses: Visit["responses"] = [];
  const pending = new Map<Request, Visit["responses"][number]>();
  let unreadBodies = 0;
  let initialRequest: Request | undefined;
  let pageStatus = 0;
  page.on("request", request => {
    const target = URL.parse(request.url());
    if (!target || !/^https?:$/.test(target.protocol)) return;
    initialRequest ??= request;
    const body = readBody(request);
    if (body === undefined) unreadBodies++;
    pending.set(request, describeTraffic(target, body, request.headers(), request === initialRequest));
  });
  page.on("response", response => {
    const target = URL.parse(response.url());
    if (!target || !/^https?:$/.test(target.protocol)) return;
    const request = response.request();
    if (request.resourceType() === "script" && response.ok()) scriptOrigins.add(target.origin);
    if (request.isNavigationRequest() && response.frame() === page.mainFrame()) {
      pageStatus = response.status();
    }
    const hints = pending.get(request);
    if (hints) {
      responses.push(hints);
      pending.delete(request);
    }
  });

  // Chrome can reject navigation after it has received an empty HTTP error response.
  const main = await page.goto(url.href, { waitUntil: "domcontentloaded", timeout: 20_000 }).catch(() => null);
  if (pageStatus >= 400) throw new Error(`HTTP ${pageStatus}`);
  if (!main) throw new Error("Page unavailable");
  await page.waitForTimeout(3000);
  if (pageStatus >= 400) throw new Error(`HTTP ${pageStatus}`);
  const destination = new URL(page.url());
  if (!/^https?:$/.test(destination.protocol)) throw new Error("Unsupported destination");
  const inputs = await page.locator("input:visible:enabled").evaluateAll(elements =>
    elements.map(element => {
      const input = element as HTMLInputElement;
      return { type: input.type, name: input.name, autocomplete: input.autocomplete };
    }),
  );
  const storageKeys = await page.evaluate(() => {
    try {
      return localStorage.length;
    } catch {
      return null;
    }
  });
  const source = await readNotices(page).then(analyzeNotices).catch(() => null);
  const cookies = await page.context().cookies();
  const persistent = cookies.filter(cookie => cookie.expires > 0);
  const visitedSite = site(destination.hostname);
  const externalCookieSites = persistent.map(cookie => site(cookie.domain)).filter(domain => domain !== visitedSite);
  return {
    destination: visitedSite,
    responses: responses.slice(),
    incomplete: pending.size,
    unanswered: [...pending.values()],
    unreadBodies,
    inputs: inputCategories(inputs),
    persistentCookies: persistent.length,
    sessionCookies: cookies.length - persistent.length,
    externalCookieSites: [...new Set(externalCookieSites)].sort(),
    storageKeys,
    source,
  };
}

interface VisitOptions {
  demo: boolean;
  terms: boolean;
  followSignup: boolean;
  jurisdictions: Jurisdiction[];
  explain: boolean;
}

async function inspectVisit(browser: Browser, url: URL, options: VisitOptions) {
  const { demo, terms, followSignup, jurisdictions, explain } = options;
  const assessLaws = jurisdictions.length > 0;
  const context = await browser.newContext({ acceptDownloads: false, serviceWorkers: "block" });
  if (demo) await simulateVisit(context);
  const page = await context.newPage();
  const scriptOrigins = new Set<string>();
  const visit = await observe(page, url, scriptOrigins);
  const { clauses, findings, coverage, links, inline, evidence } = await readPageNotices(page, assessLaws)
    .catch(() => ({ clauses: null, findings: null, coverage: undefined, links: [], inline: undefined, evidence: undefined }));
  const documents: EvidenceSource[] = assessLaws ? await readFormNotices(page, "Current page").catch(() => []) : [];
  if (evidence) documents.push({ scope: "policy", source: "Current page", evidence });
  const signup = await findSignup(page).catch(() => null);
  await context.close();
  const { privacyLink, notices, ...signupReport } = signup
    ? await checkSignup(browser, signup, scriptOrigins, followSignup && !demo, assessLaws)
    : { note: "Signup form unavailable.", incomplete: true, privacyLink: undefined, notices: undefined };
  visit.signup = signupReport;
  const { linked, disclosures } = terms && !demo
    ? await checkVisitPolicies(browser, links, privacyLink, scriptOrigins, assessLaws)
    : { linked: [], disclosures: [] };
  if (signupReport.fields) {
    const privacy = comparisonPolicy(linked);
    const policy = privacy ?? inline;
    visit.comparison = {
      source: privacy?.source ?? (inline ? "Current page" : undefined),
      ...compareSignup(signupReport.fields, policy ?? (terms ? "unavailable" : "skipped")),
    };
  }
  if (assessLaws) {
    documents.push(...(notices ?? []), ...disclosures);
    if (terms && !demo) visit.policyCoverage = policyCoverage(documents);
    visit.assessments = jurisdictions.map(code => assess(code, documents, visit.comparison));
    visit.explain = explain;
  }
  visit.policies = [
    { source: "Current page", findings, coverage },
    ...linked.map(doc => ({
      source: `${doc.kind} · ${doc.source}` + (doc.expanded ? " · collection section expanded" : ""),
      findings: doc.findings,
      coverage: doc.coverage,
    })),
  ];
  visit.jurisdiction = {
    page: clauses,
    lookup: demo ? "off" : terms ? "automatic" : "skipped",
    linked,
  };
  return visit;
}

async function inspectPolicyUrl(browser: Browser, url: URL, codes: Jurisdiction[], explain: boolean, depth: number) {
  const { linked, disclosures } = await checkVisitPolicies(browser,
    [{ kind: "Privacy policy", url }], undefined, new Set(), true);
  const coverage = policyCoverage(disclosures);
  const policies = linked.map(doc => ({ ...doc, source: doc.kind + " · " + doc.source }));
  const lines = ["QUINCY  /  " + url.hostname + "  ·  Policy only", ""];
  if (coverage === "partial") lines.push("  Partial policy coverage. Check the original document.");
  if (coverage === "missing" || coverage === "unavailable") {
    lines.push("  No readable privacy policy. Verify the URL and the original document.");
    process.exitCode = 1;
  }
  lines.push(...policySignals(policies, depth).lines);
  if (codes.length) lines.push("", ...renderAssessments(codes.map(code => assess(code, disclosures)), explain, depth, process.stdout.columns));
  console.log(lines.join("\n"));
}

async function main(args: string[]) {
  const { remaining, selected: jurisdictions, explain } = parseAssessmentOptions(args);
  args = remaining;
  const forceColor = args.includes("--color");
  const noColor = args.includes("--no-color");
  const lookup = args.includes("--check-repo");
  const terms = !args.includes("--no-check-terms");
  const followSignup = terms && !args.includes("--no-check-signup");
  if (!terms && args.includes("--check-terms")) throw new Error("Choose either --check-terms or --no-check-terms.");
  if (forceColor && noColor) throw new Error("Choose either --color or --no-color.");
  args = args.filter(arg => !["--color", "--no-color", "--check-repo", "--check-terms", "--no-check-terms", "--no-check-signup"].includes(arg));
  if (args.length === 0 && process.stdin.isTTY) args = [await askWebsite()];
  if (args.length === 1 && args[0] === "--help") return console.log(help);
  const policyOnly = args[0] === "--policy-url";
  if (policyOnly) {
    if (!terms || lookup || !followSignup) throw new Error("Use --policy-url without visit options.");
    args.shift();
  }
  if (args.length !== 1) throw new Error(help);
  const demo = !policyOnly && args[0] === "--demo";
  const url = website(demo ? "https://shop.test" : args[0]);
  if (policyOnly && url.search) throw new Error("Use a public policy URL without query parameters.");
  if (policyOnly) url.hash = "";
  const browser = await openBrowser().catch(() => {
    throw new Error("Could not start a sandboxed browser. Check Chrome or see the Chromium setup in the README.");
  });
  try {
    let colorDepth = 1;
    if (forceColor) colorDepth = 8;
    else if (!noColor && process.stdout.isTTY && !process.env.NO_COLOR && process.env.TERM !== "dumb") {
      colorDepth = process.stdout.getColorDepth();
    }
    if (policyOnly) return await inspectPolicyUrl(browser, url, jurisdictions, explain, colorDepth);
    const visit = await inspectVisit(browser, url, { demo, terms, followSignup, jurisdictions, explain });
    if (lookup && visit.source && !demo) visit.source.github = await checkRepository(visit.source);
    if (demo) console.log("DEMO · Simulated traffic, fictional sites and values\n");
    console.log(renderVisit(visit, colorDepth, process.stdout.columns));
  } catch (error) {
    // Browser errors can include entire URLs, query values and other page data.
    const status = error instanceof Error && /^HTTP \d{3}$/.test(error.message) ? ` (${error.message})` : "";
    const hint = policyOnly ? "" : " If you know the official policy, use qc --policy-url URL.";
    throw new Error(`Could not inspect the page${status}. Check the address and browser access.` + hint);
  } finally {
    await browser.close();
  }
}

main(process.argv.slice(2)).catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
