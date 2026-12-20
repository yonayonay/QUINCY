import assert from "node:assert/strict";
import test from "node:test";
import { analyzeJurisdiction, renderJurisdiction } from "../src/jurisdiction.ts";
import { describeTraffic, renderVisit } from "../src/privacy-report.ts";
import { fetchPolicy, policyLinks, policySource } from "../src/terms.ts";

test("governing law and forum are separate, even when a clause names multiple laws", () => {
  const result = analyzeJurisdiction(`
    Purchases are governed by the federal laws of the United States and the laws of the State of California.
    For disputes we submit to the courts located in the City and County of San Francisco, California.
  `);
  assert.deepEqual(result, { laws: ["United States (federal)", "California"], courts: ["San Francisco, California"] });
  assert.deepEqual(analyzeJurisdiction("These terms are governed by and construed in accordance with the laws of England and Wales."),
    { laws: ["England and Wales"], courts: [] });
  assert.deepEqual(analyzeJurisdiction("We accept the exclusive jurisdiction of the courts of Ireland."),
    { laws: [], courts: ["Ireland"] });
});

test("keeps regional alternatives without choosing where the visitor lives", () => {
  const clauses = analyzeJurisdiction(`
    For consumers, the laws of the country in which you reside will apply to any claim.
    For business customers, California law will govern this agreement.
    The laws of the State of California govern our terms.
    Disputes must be filed in the state courts of Santa Clara County, California.
  `);
  assert.deepEqual(clauses, { laws: ["Country of residence", "California"], courts: ["Santa Clara County, California"] });
});

test("recognizes Korean governing law and court clauses", () => {
  const clauses = analyzeJurisdiction("이 약관은 대한민국 법률에 따라 해석됩니다. 서울중앙지방법원을 제1심 전속관할 법원으로 합니다.");
  assert.deepEqual(clauses, { laws: ["South Korea"], courts: ["Seoul Central District Court"] });
});

test("addresses, storage regions, regulations and unrelated courts are insufficient", () => {
  const clauses = analyzeJurisdiction(`
    Our office is in London. Data is stored in Ireland. We comply with the laws of California.
    Data processing is governed by UK GDPR. Our service is governed by us.
    Our terms are not governed by the laws of New York. Courts in Toronto publish statistics.
    서버 위치는 대한민국입니다. 서울중앙지방법원 근처에 사무실이 있습니다.
  `);
  assert.deepEqual(clauses, { laws: [], courts: [] });
});

test("reports sources, missing coverage and exceptions without exposing nearby text or changing priority", () => {
  const url = new URL("https://example.com");
  const report = renderVisit({
    destination: url.hostname, responses: [describeTraffic(url, null, {}, true)],
    inputs: [], persistentCookies: 0, sessionCookies: 0, storageKeys: 0,
    externalCookieSites: [], incomplete: 0, unreadBodies: 0,
    jurisdiction: {
      page: analyzeJurisdiction("Contact private@example.com in Dublin."), lookup: "automatic",
      linked: [
        { kind: "Terms of service", source: "docs.example.com",
          clauses: analyzeJurisdiction("Governing law: British Columbia, Canada. Private: secret. Venue: \x1b[31msecret.") },
        { kind: "Privacy policy", source: "example.com", clauses: null },
      ],
    },
  });
  assert.match(report, /\[OK\]/);
  assert.match(report, /Terms of service · docs.example.com\n +Governing law: British Columbia, Canada/);
  assert.match(report, /Courts \/ venue: Unknown/);
  assert.match(report, /Privacy policy · example.com · Unavailable/);
  assert.match(report, /exceptions/);
  assert.doesNotMatch(report, /Dublin|secret|private@|\x1b/);
  const unknown = renderJurisdiction({ page: null, lookup: "skipped", linked: [] }).join("\n");
  assert.match(unknown, /Current page · Unavailable/);
  assert.match(unknown, /Governing law: Unknown/);
  assert.match(unknown, /--no-check-terms/);
});

const page = new URL("https://shop.example.com/signup");
const terms = (href: string) => ({ href, label: "Terms", rel: "" });

test("selects at most one labeled link per kind, dropping fragments and referral tags", () => {
  const links = policyLinks(page, [
    { label: "Newsletter", rel: "", href: "/mail" },
    terms("https://docs.example.com/terms?ref=private#secret"), terms("/second"),
    { label: "개인정보 처리방침", rel: "", href: "/privacy?entry_point=secret" },
  ]);
  assert.deepEqual(links.map(link => link.url.href), ["https://docs.example.com/terms", "https://shop.example.com/privacy"]);
  assert.equal(policyLinks(page, [{ label: "", rel: "privacy-policy", href: "/policy" }])[0].kind, "Privacy policy");
  assert.equal(policyLinks(page, [{ label: "이용약관", rel: "", href: "/policy" }])[0].kind, "Terms of service");
});

test("uses a linked legal directory for missing documents and prefers direct links", () => {
  const directory = terms("/policies?ref=secret");
  const privacy = { label: "Privacy Policy", href: "/privacy/policy/?entry_point=secret", rel: "" };
  const links = policyLinks(page, [directory, privacy]);
  assert.deepEqual(links.map(link => link.kind), ["Privacy policy", "Policy directory"]);
  assert.deepEqual(links.map(link => link.url.pathname), ["/privacy/policy/", "/policies"]);
  assert.deepEqual(policyLinks(page, [directory, privacy, terms("/legal/terms")]).map(link => link.kind),
    ["Privacy policy", "Terms of service"]);
  assert.deepEqual(policyLinks(page, []), []);
});

test("skips cross-site, credentialed, query-dependent, non-web, duplicate and downgrade links", () => {
  assert.deepEqual(policyLinks(page, [
    "#section", "https://example.com.other.test/legal", "https://user:secret@example.com/",
    "https://example.com:8443/", "/terms?token=private", "file:///terms", "http://example.com/",
  ].map(terms)), []);
  assert.deepEqual(policyLinks(new URL("https://one.github.io"), [terms("https://two.github.io/terms")]), []);
  assert.equal(policyLinks(page, [terms("/terms"), { label: "Privacy", rel: "", href: "/terms#privacy" }]).length, 1);
});

test("revalidates redirects and never forwards visit credentials or follows off-site locations", async () => {
  const calls: string[] = [];
  const result = await fetchPolicy(new URL("/terms", page), async (input, options) => {
    calls.push(String(input));
    assert.equal(options?.credentials, "omit");
    assert.equal(options?.redirect, "manual");
    assert.equal(options?.headers, undefined);
    return Response.redirect(calls.length === 1 ? "https://docs.example.com/en?ref=private" : "https://other.test/");
  });
  assert.equal(result, null);
  assert.deepEqual(calls, ["https://shop.example.com/terms", "https://docs.example.com/en"]);
});

test("policy reads are bounded and reject HTTP errors and non-HTML responses", async () => {
  const headers = { "content-type": "text/html" };
  for (const response of [
    new Response("error", { status: 403, headers }), new Response("text"),
    new Response("x".repeat(2 * 1024 * 1024 + 1), { headers }),
  ]) assert.equal(await fetchPolicy(page, async () => response), null);
  const doc = await fetchPolicy(page, async () => new Response("<p>Terms</p>", { headers }));
  assert.deepEqual(doc, { url: page, html: "<p>Terms</p>" });
});

test("a policy directory identifies public documents from paths and hides private paths or queries", () => {
  const directory = new URL("/policies", page);
  const links = policyLinks(directory, ["/user/private/terms", "/terms?token=secret", "/legal/terms?ref=secret#private",
    "/privacy/policy/"].map(href => ({ label: "", rel: "", href })));
  assert.deepEqual(links.map(link => policySource(link.url)), [
    "https://shop.example.com/legal/terms", "https://shop.example.com/privacy/policy/",
  ]);
  assert.equal(policySource(new URL("/private/id?key=secret", page)), page.hostname);
  const report = renderJurisdiction({
    page: analyzeJurisdiction(""), lookup: "automatic",
    linked: links.map(link => ({ kind: link.kind, source: policySource(link.url), clauses: analyzeJurisdiction("") })),
  }).join("\n");
  assert.match(report, /Terms of service · https:\/\/shop.example.com\/legal\/terms/);
  assert.match(report, /Privacy policy · https:\/\/shop.example.com\/privacy\/policy/);
  assert.doesNotMatch(report, /secret|private|run qc|--check-terms/);
});

test("distinguishes district courts from county venues in a single clause", () => {
  const clauses = analyzeJurisdiction("File disputes in the U.S. District Court for the Northern District of California or a state court in San Mateo County.");
  assert.deepEqual(clauses, { laws: [], courts: ["Northern District of California", "San Mateo County"] });
});

test("policy decoding follows a supported HTTP or HTML charset and keeps UTF-8 as the default", async () => {
  const bytes = Buffer.from("c8b8bff8b0a1c0d420bdc320c0ccb8dec0cfc0bb20bcf6c1fdc7d5b4cfb4d92e", "hex");
  for (const meta of [true, false]) {
    const body = Buffer.concat([Buffer.from(meta ? '<meta charset="EUC-KR">' : ''), bytes]);
    const result = await fetchPolicy(page, async () => new Response(body, { headers: {
      "content-type": meta ? "text/html" : "text/html; charset=EUC-KR",
    } }));
    assert(result?.html.endsWith("회원가입 시 이메일을 수집합니다."));
  }
});

test("excluded laws and venues do not suppress affirmative alternatives", () => {
  for (const line of [
    "The courts in Seattle lack jurisdiction over any disputes.",
    "Disputes may not be filed in the courts of California.",
    "The courts of Ontario have no jurisdiction over claims.",
    "서울중앙지방법원에는 관할권이 없습니다.",
  ]) assert.deepEqual(analyzeJurisdiction(line), { laws: [], courts: [] });
  assert.deepEqual(analyzeJurisdiction("이 약관은 미국 법률이 아닌 대한민국 법률에 따라 해석합니다."),
    { laws: ["South Korea"], courts: [] });
  assert.deepEqual(analyzeJurisdiction("서울중앙지방법원에는 관할권이 없으며 부산지방법원이 관할합니다."),
    { laws: [], courts: ["Busan District Court"] });
  assert.deepEqual(analyzeJurisdiction("These terms are not governed by the laws of California but governed by the laws of Canada."),
    { laws: ["Canada"], courts: [] });
  assert.deepEqual(analyzeJurisdiction("Disputes must be filed in the courts of Dublin, not the courts of Seattle."),
    { laws: [], courts: ["Dublin"] });
  assert.deepEqual(analyzeJurisdiction("For customers in Asia the courts of Seoul have jurisdiction, whereas for others the courts of London have jurisdiction."),
    { laws: [], courts: ["Seoul", "London"] });
});

test("a BOM takes precedence over document declarations and unsupported encodings fail closed", async () => {
  const text = "회원가입 시 이메일을 수집합니다.";
  for (const encoding of ["utf8", "utf16le"] as const) {
    const document = await fetchPolicy(page, async () => new Response(Buffer.from("\ufeff" + text, encoding),
      { headers: { "content-type": "text/html; charset=unknown-encoding" } }));
    assert.equal(document?.html, text);
  }
  assert.equal(await fetchPolicy(page, async () => new Response("document",
    { headers: { "content-type": "text/html; charset=unknown-encoding" } })), null);
});

test("Korean governing law and court exclusions are local to the excluded alternative", () => {
  const none = { laws: [], courts: [] };
  assert.deepEqual(analyzeJurisdiction("이 약관에는 미국 법률이 적용되지 않습니다."), none);
  assert.deepEqual(analyzeJurisdiction("이 계약의 관할 법원은 서울중앙지방법원이 아닙니다."), none);
  assert.deepEqual(analyzeJurisdiction("이 약관은 미국 법률이 아닌 대한민국 법률에 따라 해석됩니다."),
    analyzeJurisdiction("이 약관은 대한민국 법률에 따라 해석됩니다."));
});

test("the applicable law after a Korean rejection retains the subject of the clause", () => {
  for (const text of [
    "이 약관에는 미국 법률이 적용되지 않고 대한민국 법률이 적용됩니다.",
    "이 약관은 미국 법률을 적용하지 않으며 대한민국 법률을 적용합니다.",
  ]) assert.deepEqual(analyzeJurisdiction(text), { laws: ["South Korea"], courts: [] });
  assert.deepEqual(analyzeJurisdiction("이 계약의 관할 법원은 서울중앙지방법원이 아니라 부산지방법원입니다."),
    { laws: [], courts: ["Busan District Court"] });
});

test("privacy routes handle trust centers and corporate menus without following placeholder links", () => {
  const privacy = (href: string, label: string) => ({ href, label, rel: "" });
  const select = (...links: ReturnType<typeof privacy>[]) => policyLinks(page, links).map(link => link.url.pathname);
  assert.deepEqual(select(privacy("/page/javascript;", "개인정보처리방침"),
    privacy("/policy/privacyPolicy/companySitePrivacyPolicy", "기업사이트 바로가기")), ["/policy/privacyPolicy/companySitePrivacyPolicy"]);
  assert.deepEqual(select(privacy("/trust/privacy-policy#rights", "Your privacy rights")), ["/trust/privacy-policy"]);
  assert.deepEqual(select(privacy("/trust/privacy-policy?user=synthetic-value", "Your privacy rights"),
    privacy("/rights", "Your privacy rights"), privacy("/news/privacy-policy-changes", "Changes")), []);
  assert.equal(policySource(new URL("/policy/privacyPolicy/privatePrivacyPolicy", page)), page.hostname);
});

test("public policy routes respect explicit labels, locales and tracking boundaries", () => {
  const link = (href: string, label = "") => ({ href, label, rel: "" });
  for (const candidate of [
    link("https://privacy.example.com/policies/", "Privacy Policy"),
    link("/en-US/privacy/websites/", "Our websites and cookies privacy notice"),
    link("/privacy/website/", "Website"),
    link("/en/trust/privacy/privacy-statement/"),
    link("/legal/privacy-policy?trk=synthetic-value", "Privacy Policy"),
    link("/helper/privacy.do?type=www", "개인정보 처리방침"),
  ]) {
    const [result] = policyLinks(page, [candidate]);
    assert.equal(result?.kind, "Privacy policy", candidate.href);
    assert.equal(result.url.search, "");
  }
  for (const path of ["/legal/privacy-policy?trk=x&token=private", "/privacy/website/account", "/helper/privacy.do?type=secret",
    "/products/privacy/website", "https://unrelated.test/privacy/website/"]) {
    assert.deepEqual(policyLinks(page, [link(path)]), []);
  }
});

test("prioritize an explicit policy over topic and product links and scope public selectors to policy reads", async () => {
  const links = policyLinks(page, [
    { label: "Privacy", href: "/issues/privacy", rel: "" },
    { label: "Privacy Policy", href: "/policy", rel: "" },
  ]);
  assert.equal(links[0].url.pathname, "/policy");
  const url = new URL("/helper/privacy.do", page);
  let count = 0;
  const result = await fetchPolicy(url, async () => ++count === 1
    ? Response.redirect(url.href + "?type=www")
    : new Response("Policy", { headers: { "Content-Type": "text/html" } }));
  assert.equal(result?.url.search, "?type=www");
  assert(!policySource(result!.url).includes("?"));
  for (const path of ["/profile?type=www", "/helper/privacy.do?type=www&id=secret"]) {
    assert.equal(await fetchPolicy(url, async () => Response.redirect(new URL(path, page))), null);
  }
});

test("specific policy labels take precedence over generic privacy hubs in either order", () => {
  const docs = [
    { label: "Privacy Statement", href: "/terms/privacy-statement", rel: "" },
    { label: "Privacy", href: "/privacy", rel: "" },
    { label: "Privacy", href: "/terms/privacy-statement", rel: "" },
  ];
  for (const links of [docs, docs.slice().reverse()]) {
    assert.equal(policyLinks(page, links)[0].url.pathname, "/terms/privacy-statement");
  }
});
