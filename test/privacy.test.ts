import assert from "node:assert/strict";
import test from "node:test";
import { describeTraffic, inputCategories, renderVisit, site, website, type Visit } from "../src/privacy-report.ts";

test("defaults to HTTPS and rejects credentials and non-web addresses without echoing the input", () => {
  assert.equal(website("shop.example.com/deals").href, "https://shop.example.com/deals");
  assert.equal(website("http://localhost:3000").origin, "http://localhost:3000");
  for (const address of ["file:///private", "data:text/plain,private", "https://user:private@test.com", ""]) {
    assert.throws(() => website(address), { message: /^Enter a website .*without credentials\.$/ });
  }
});

test("site grouping respects public and private suffixes", () => {
  assert.equal(site("images.shop.example.co.uk"), "example.co.uk");
  assert.notEqual(site("a.github.io"), site("b.github.io"));
  assert.equal(site(".example.com"), "example.com");
  assert.equal(site("127.0.0.1"), "127.0.0.1");
});

test("the report distinguishes user-supplied fields, page traffic and visible inputs", () => {
  const initial = describeTraffic(new URL("https://shop.test/private?fbclid=secret"), null, {}, true);
  const external = describeTraffic(
    new URL("https://events.metrics.test/private?visitor_id=secret&phone="),
    { profile: [{ postalCode: "secret" }], other: "private", email: null },
    { referer: "https://shop.test/items?order=secret", "user-agent": "private" },
    false,
  );
  const report = renderVisit({
    destination: "shop.test",
    responses: [initial, external, external],
    inputs: inputCategories([{ name: "private", type: "email", autocomplete: "" }]),
    persistentCookies: 1, sessionCookies: 0, storageKeys: 0, externalCookieSites: ["metrics.test"],
    incomplete: 1, unreadBodies: 1,
  });
  assert.match(report, /URL you entered .*ad click ID/);
  assert.match(report, /metrics\.test \(external\) .*visitor ID/);
  assert.equal(report.match(/visitor ID/g)?.length, 1);
  assert.match(report, /Request body fields suggest postal code/);
  assert.match(report, /cross-site referrer/);
  assert.match(report, /persistent cookie/);
  assert.match(report, /Visible input categories: email/);
  assert.equal(report.match(/email/g)?.length, 1);
  assert.doesNotMatch(report, /private|secret|phone|order=|visitor_id/);
});

test("a same-site referrer and an ordinary external resource alone do not trigger risk signals", () => {
  const first = describeTraffic(website("img.shop.test"), null, { referer: "https://shop.test/?q=x" }, false);
  const second = describeTraffic(website("fonts.test"), null, {}, false);
  const report = renderVisit({
    destination: "shop.test", responses: [first, second], inputs: [],
    persistentCookies: 0, sessionCookies: 0, storageKeys: 0, externalCookieSites: [],
    incomplete: 0, unreadBodies: 0,
  });
  assert.match(report, /No matching signals in this visit/);
  assert.match(report, /fonts\.test  1  \(external\)/);
  assert.doesNotMatch(report, /safe|risk-free/i);
});

const simpleVisit: Visit = {
  destination: "shop.test",
  responses: [describeTraffic(website("shop.test"), null, {}, true)],
  inputs: ["email"], persistentCookies: 0, sessionCookies: 0, storageKeys: 0,
  externalCookieSites: [], incomplete: 0, unreadBodies: 0,
};

test("an uneventful visit gets a scoped green OK and plain text keeps the same label", () => {
  const plain = renderVisit(simpleVisit);
  const colored = renderVisit(simpleVisit, 8);
  assert.match(plain, /shop\.test  \[OK\]/);
  assert.match(colored, /\x1b\[1;32m\[OK\]\x1b\[0m/);
  assert.equal(colored.replace(/\x1b\[[\d;]+m/g, ""), plain);
  assert.doesNotMatch(plain, /safe|risk-free|\x1b/i);
});

test("a partial inspection or persistent storage prevents an OK result independently", () => {
  for (const detail of [
    { incomplete: 1 }, { unreadBodies: 1 }, { storageKeys: null }, { responses: [] },
    { storageKeys: 1 }, { persistentCookies: 1 },
  ]) {
    const report = renderVisit({ ...simpleVisit, ...detail });
    assert.match(report, /shop\.test  \[REVIEW\]/);
    assert.doesNotMatch(report, /No matching signals|\[OK\]|\[HIGH\]/);
  }
});

test("the reported 35-response visit shows orange review reasons for storage and missing bodies", () => {
  const responses = [
    ...Array(9).fill(describeTraffic(website("facebook.com"), null, {}, false)),
    ...Array(25).fill(describeTraffic(website("fbcdn.net"), null, {}, false)),
    describeTraffic(website("instagram.com"), null, {}, false),
  ];
  const visit = { ...simpleVisit, destination: "facebook.com", responses,
    persistentCookies: 7, storageKeys: 4, unreadBodies: 3 };
  const report = renderVisit(visit, 8);
  assert.match(report, /facebook\.com  \x1b\[1;38;5;208m\[REVIEW\]\x1b\[0m/);
  assert.match(report, /35 total/);
  assert.match(report, /could not be analyzed: 3/);
  assert.match(report, /persistent cookies and local storage/);
  assert.match(report, /7 persistent/);
  assert.match(report, /Local storage keys on the page: 4/);
  assert.match(renderVisit(visit, 4), /\x1b\[1;33m\[REVIEW\]/);
});

test("sensitive field hints in exposed contexts take priority and keep values out of the report", () => {
  const warning = describeTraffic(website("metrics.test/?visitor_id=private"), null, {}, false);
  for (const request of [
    describeTraffic(website("shop.test/?email=private"), null, {}, false),
    describeTraffic(website("metrics.test"), { profile: { phone: "private" } }, {}, false),
    describeTraffic(website("http://shop.test"), { birthDate: "private" }, {}, false),
    describeTraffic(website("metrics.test"), null, { referer: "https://shop.test/?lat=private" }, false),
  ]) {
    const report = renderVisit({ ...simpleVisit, responses: [warning, request] }, 8);
    assert.match(report, /shop\.test  \x1b\[1;31m\[HIGH\]\x1b\[0m/);
    assert.match(report, /Privacy signals\n  \x1b\[1;31m\[HIGH\]/);
    assert.match(report, /\[REVIEW\]/);
    assert.doesNotMatch(report, /private|\[OK\]/);
  }
  const sameSite = describeTraffic(website("shop.test"), { email: "private" }, {}, false);
  assert.match(renderVisit({ ...simpleVisit, responses: [sameSite] }), /shop\.test  \[REVIEW\]/);
});

test("credentials in URLs, cross-site referrers and external bodies are high priority without values", () => {
  for (const key of ["password", "access_token", "refreshToken", "authorization", "api-key"]) {
    for (const request of [
      describeTraffic(website("shop.test/?" + key + "=dummy-fixture"), null, {}, true),
      describeTraffic(website("other.test"), { [key]: "dummy-fixture" }, {}, false),
      describeTraffic(website("other.test"), null, { referer: "https://shop.test/?" + key + "=dummy-fixture" }, false),
    ]) {
      const output = renderVisit({ ...simpleVisit, responses: [request] });
      assert.match(output, /shop\.test  \[HIGH\]/);
      assert(!output.includes("dummy-fixture"));
    }
  }
  assert.deepEqual(describeTraffic(website("shop.test/?password=&token_count=2"), null, {}, true).query, []);
});

test("preserves parent hints for arrays and parses nested form keys without exposing values", () => {
  const hints = (value: unknown) => describeTraffic(website("example.test"), value, {}, false).body;
  for (const value of [{ email: ["synthetic-value"] }, { profile: [{ email: "synthetic-value" }] },
    new URLSearchParams("user[email]=synthetic-value&list[0][email][]=synthetic-value")]) {
    assert.deepEqual(hints(value), ["email"]);
  }
  assert.deepEqual(hints({ email: [], phone: ["", null] }), []);
  assert.deepEqual(hints(new URLSearchParams("contact[phone][]=synthetic-value")), ["phone"]);
});

test("only nonempty credential headers contribute fixed labels", () => {
  const request = describeTraffic(website("other.test"), null, {
    Authorization: "synthetic-value", "x-api-key": "synthetic-value", "x-trace": "synthetic-value",
    "access-token": " ",
  }, false);
  const report = renderVisit({ ...simpleVisit, responses: [request] });
  assert.deepEqual(request.credentialHeaders, ["authorization", "API key"]);
  assert(!/synthetic-value|x-trace|access token/i.test(report));
  assert.match(report, /\[HIGH\].*headers suggest authorization, API key/);
});

test("body traversal flags the depth limit while retaining shallower hints", () => {
  let nested: Record<string, unknown> = { email: "synthetic-value" };
  for (let i = 0; i < 7; i++) nested = { data: nested };
  const request = (body: unknown) => describeTraffic(website("shop.test"), body, {}, false);
  assert.deepEqual(request(nested).body, ["email"]);
  assert.doesNotMatch(renderVisit({ ...simpleVisit, responses: [request(nested)] }), /nesting limit/);
  const deep = request({ data: nested });
  const mixed = request({ phone: "synthetic-value", data: nested });
  assert.deepEqual(mixed.body, ["phone"]);
  for (const traffic of [deep, mixed]) {
    const output = renderVisit({ ...simpleVisit, responses: [traffic] });
    assert.match(output, /shop\.test  \[REVIEW\]/);
    assert.match(output, /nesting limit/);
    assert.doesNotMatch(output + JSON.stringify(traffic), /synthetic-value/);
  }
});
