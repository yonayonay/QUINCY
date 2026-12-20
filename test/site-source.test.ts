import assert from "node:assert/strict";
import test from "node:test";
import { analyzeNotices, checkRepository, renderSource } from "../src/site-source.ts";
import { describeTraffic, renderVisit, website } from "../src/privacy-report.ts";

test("a site statement, site source and page content license retain their own scopes", () => {
  const info = analyzeNotices([
    { kind: "text", text: "This website is open source. Website code is licensed under MIT." },
    { kind: "link", text: "Website source code", href: "https://codeberg.org/demo/site.git?secret=1#token" },
    { kind: "license", text: "Terms", href: "https://creativecommons.org/licenses/by-sa/4.0/" },
  ]);
  const report = renderVisit({
    destination: "demo.test", source: info,
    responses: [describeTraffic(website("demo.test"), null, {}, true)],
    inputs: [], incomplete: 0, unreadBodies: 0, persistentCookies: 0,
    sessionCookies: 0, storageKeys: 0, externalCookieSites: [],
  });
  assert.match(report, /demo\.test  \[OK\]/);
  assert.match(report, /Open source \(site statement\)/);
  assert.match(report, /Code license: MIT\n/);
  assert.match(report, /Page content license: CC BY-SA 4.0/);
  assert.deepEqual(info.sources, ["https://codeberg.org/demo/site"]);
  assert.doesNotMatch(report, /secret|token/);
});

test("the Bootstrap footer assigns MIT to code and CC BY to documentation", () => {
  const info = analyzeNotices([
    { kind: "text", text: "Code licensed MIT, docs CC BY 3.0." },
    { kind: "link", text: "GitHub", href: "https://github.com/twbs" },
    { kind: "license", text: "MIT", href: "https://github.com/twbs/bootstrap/blob/main/LICENSE" },
    { kind: "license", text: "CC BY 3.0", href: "https://creativecommons.org/licenses/by/3.0/" },
  ]);
  assert.deepEqual(info.projects, ["https://github.com/twbs/bootstrap"]);
  assert.deepEqual(info.code, ["MIT"]);
  assert.deepEqual(info.content, ["CC BY 3.0"]);
  assert.deepEqual(info.declarations, []);
});

test("a library link or a content license cannot establish the site's implementation", () => {
  const info = analyzeNotices([
    { kind: "text", text: "This website uses an open source library licensed under MIT." },
    { kind: "link", text: "View on GitHub", href: "https://github.com/demo/library" },
    { kind: "license", text: "", href: "https://spdx.org/licenses/Apache-2.0.html" },
    { kind: "projectLicense", text: "AGPL-3.0-only" },
  ]);
  assert.deepEqual(info.content, ["Apache-2.0"]);
  assert.deepEqual(info.project, ["AGPL-3.0-only"]);
  assert.deepEqual(info.code, []);
  assert.match(renderSource(info).join("\n"), /Website implementation: Unknown/);
  assert.match(renderSource(analyzeNotices([])).join("\n"), /Website implementation: Unknown/);
});

test("the optional lookup uses only a normalized, site-specific GitHub repository", async () => {
  const info = analyzeNotices([
    { kind: "link", text: "Website source", href: "https://github.com/demo/site?secret=1" },
    { kind: "link", text: "GitHub", href: "https://github.com/demo/library" },
  ]);
  let endpoint;
  const result = await checkRepository(info, async (url, options) => {
    endpoint = url;
    assert.equal(options?.redirect, "error");
    assert.equal(options?.credentials, "omit");
    return Response.json({ private: false, full_name: "demo/site", license: { spdx_id: "MIT" } });
  });
  assert.equal(endpoint, "https://api.github.com/repos/demo/site");
  assert.match(result, /public .*license: MIT/);
  const unidentified = await checkRepository(info, async () =>
    Response.json({ private: false, full_name: "demo/site", license: { spdx_id: "NOASSERTION" } }));
  assert.match(unidentified, /unidentified/);
  const unavailable = await checkRepository(info, async () => new Response(null, { status: 403 }));
  assert.match(unavailable, /Unavailable .*403/);
});

test("ambiguous links and lookalike hosts never initiate a repository request", async () => {
  const unsafe = analyzeNotices([
    { kind: "link", text: "Source", href: "https://github.com.evil.test/user/site" },
    { kind: "link", text: "Source", href: "https://user:private@github.com/user/site" },
    { kind: "link", text: "GitHub", href: "https://github.com/topics/site" },
  ]);
  assert.deepEqual(unsafe.projects, []);
  const multiple = analyzeNotices([
    { kind: "repository", text: "", href: "https://github.com/demo/site" },
    { kind: "repository", text: "", href: "https://github.com/demo/project" },
  ]);
  for (const info of [unsafe, multiple]) {
    const result = await checkRepository(info, async () => assert.fail("Unexpected lookup"));
    assert.match(result, /Skipped/);
  }
});

test("license notices preserve dual licenses and exclude negated or superseded ones", () => {
  const licenses = (text: string) => analyzeNotices([{ kind: "text", text }]).code;
  assert.deepEqual(licenses("This website code is not licensed under MIT."), []);
  assert.deepEqual(licenses("This website is open source under Apache-2.0, not MIT."), ["Apache-2.0"]);
  assert.deepEqual(licenses("This website code is licensed under MIT OR Apache-2.0."), ["MIT", "Apache-2.0"]);
  assert.deepEqual(licenses("This website code is no longer licensed under MIT but is now licensed under Apache-2.0."), ["Apache-2.0"]);
  assert.deepEqual(licenses("Website code changed from MIT to Apache-2.0."), ["Apache-2.0"]);
  assert.deepEqual(licenses("이 웹사이트의 코드는 MIT 라이선스가 아닌 Apache-2.0 라이선스를 따릅니다."), ["Apache-2.0"]);
});

test("past and disclaimed licenses do not become current licenses", () => {
  const licenses = (text: string) => analyzeNotices([{ kind: "text", text }]).code;
  assert.deepEqual(licenses("Website code was formerly licensed under MIT."), []);
  assert.deepEqual(licenses("Website code previously licensed under MIT, now under Apache-2.0."), ["Apache-2.0"]);
  assert.deepEqual(licenses("이 웹사이트의 코드는 MIT 라이선스를 사용하지 않습니다."), []);
  assert.deepEqual(licenses("이 웹사이트의 코드는 MIT 라이선스를 사용하지 않고 Apache-2.0 라이선스를 사용합니다."), ["Apache-2.0"]);
});
