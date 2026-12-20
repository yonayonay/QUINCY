import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer, type RequestListener } from "node:http";
import test, { type TestContext } from "node:test";
import { promisify } from "node:util";
import { chromium } from "playwright-core";
import { withLinkedPage } from "../../src/linked-page.ts";

async function localSite(t: TestContext, handle: RequestListener) {
  const server = createServer((req, res) => {
    if (req.url === "/favicon.ico") return res.writeHead(204).end();
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    return handle(req, res);
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); server.closeAllConnections(); });
  const address = server.address();
  assert(address && typeof address !== "string");
  return "http://127.0.0.1:" + address.port;
}

async function inspect(url: string, ...flags: string[]) {
  const { stdout, stderr } = await promisify(execFile)(process.execPath, ["src/privacy.ts", "--no-color", ...flags, url], { timeout: 30000 });
  assert(!(stdout + stderr).includes("synthetic-value"), "Fixture data must be redacted");
  return stdout;
}

async function openBrowser(t: TestContext) {
  const browser = await chromium.launch({ channel: "chrome", chromiumSandbox: true })
    .catch(() => chromium.launch({ chromiumSandbox: true }));
  t.after(() => browser.close());
  return browser;
}

const form = '<form aria-label="Sign up"><input type="email" required><input type="tel" required></form>';
const details = "<p>At signup we collect your email.</p><p>Your phone number is optional at signup.</p>";

test("an attempted request without a response retains field hints and stays out of response counts", async t => {
  let received = false;
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end(`<script>
      fetch("/send?email=synthetic-value&password=synthetic-value", {method:"POST",headers:{"Content-Type":"application/json","X-API-Key":"synthetic-value"},
        body:JSON.stringify({phone:"synthetic-value"})}).catch(()=>{})
    </script>`);
    req.on("data", () => { received = true; });
    return req.on("end", () => res.destroy());
  });
  const output = await inspect(base);
  assert(received);
  assert.match(output, /\[HIGH\].*No observed response.*email/);
  assert.match(output, /\[HIGH\].*No observed response.*password/);
  assert.match(output, /\[HIGH\].*No observed response.*api key/i);
  assert.match(output, /\[HIGH\].*No observed response.*phone/);
  assert.match(output, /HTTP responses by site +·  1 total/);
});

test("the comparison uses both parent and detail policy evidence", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end(form + '<a href="/privacy">Privacy</a>');
    if (req.url === "/privacy") return res.end('<p>We collect device information.</p><a href="/privacy/policy/">Privacy policy</a>');
    return res.end(details);
  });
  const output = await inspect(base);
  assert.match(output, /Phone +Required +Optional at signup +\[HIGH\]/);
  assert.match(output, /Policy +· .*\/privacy .*\/privacy\/policy\//);
  assert.match(output, /Other collection · device information/);
});

test("linked sessions restrict requests from other browsing contexts", async t => {
  const extra: string[] = [];
  const base = await localSite(t, (req, res) => {
    if (req.url === "/privacy") return res.end(`<body>Privacy policy
      <script>
        window.open("/popup");
        new Worker("/worker.js");
        fetch("/blocked",{method:"POST"}).catch(()=>{});
      </script></body>`);
    if (req.url === "/worker.js") {
      res.setHeader("Content-Type","application/javascript");
      return res.end('fetch("/worker-event",{method:"POST"}).catch(()=>{})');
    }
    extra.push(req.method === "GET" ? "other document" : "write");
    return res.end();
  });
  const browser = await openBrowser(t);
  await withLinkedPage(browser, new URL("/privacy", base), new Set(), "policy", async page => {
    await page.waitForTimeout(450);
  });
  assert.deepEqual(extra, []);
});

test("a failed signup visit is reported as incomplete while a site without a link stays neutral", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/signup") return res.writeHead(404).end();
    return res.end(req.url === "/" ? '<a href="/signup">Sign up</a>' : "<p>Welcome</p>");
  });
  const [failed, none, skipped] = await Promise.all([inspect(base), inspect(base + "/none"), inspect(base, "--no-check-signup")]);
  assert.match(failed, /127\.0\.0\.1  \[REVIEW\]/);
  assert.match(failed, /Signup page unavailable/);
  assert.match(none, /127\.0\.0\.1  \[OK\]/);
  assert.match(skipped, /127\.0\.0\.1  \[OK\]/);
  assert.match(skipped, /Linked signup page skipped/);
});

test("a search input cannot finish signup discovery before the form renders", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end('<a href="/signup">Sign up</a>');
    return res.end(`<input type="search"><main></main><script>
      setTimeout(() => document.querySelector("main").innerHTML = '<form aria-label="Sign up">' +
      '<fieldset><legend>Contact name and phone</legend>' +
      '<label>First name<input required></label><label>Last name<input required></label>' +
      '<label>Email<input type="email" aria-describedby="hint" required></label>' +
      '<p id="hint">We never ask for your phone number.</p></fieldset></form>',350)
      setTimeout(() => document.querySelector("form").insertAdjacentHTML("beforeend",
        '<label>Verification code sent to your phone<input autocomplete="one-time-code"></label><input type="password" required>'),520)
    </script>`);
  });
  const output = await inspect(base);
  assert.match(output, /First name +Required/);
  assert.match(output, /Last name +Required/);
  assert.match(output, /Email +Required/);
  assert.match(output, /Password +Required/);
  assert.match(output, /Unrecognized controls: 1/);
  assert.doesNotMatch(output, /Email or phone|No recognizable|Phone +Required/);
});

test("a failed policy link falls back to an explicitly labelled inline policy", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end(form + '<section aria-label="Privacy policy">' + details +
      '</section><a href="/privacy">Privacy</a>');
    return res.writeHead(404).end();
  });
  const output = await inspect(base);
  assert.match(output, /Policy +· Current page/);
  assert.match(output, /Phone +Required +Optional at signup +\[HIGH\]/);
  assert.match(output, /Privacy policy · .*Unavailable/);
});

test("policy parsing handles visibility, safe base URLs, and unrelated async changes", async t => {
  const { checkTerms } = await import("../../src/terms.ts");
  const requests: string[] = [];
  const base = await localSite(t, (req, res) => {
    requests.push(req.url!);
    switch (req.url) {
      case "/legal":
        return res.end('<base href="/en/"><a href="notice">Privacy Policy</a>');
      case "/en/notice":
        return res.end(`<style>.old { display:none }</style>
          <p class="old">We sell your email to advertisers.</p>
          <p style="display:none">We sell phone numbers to advertisers.</p>
          <div style="visibility:hidden">We sell location to advertisers.</div>
          <details><summary>Information we collect</summary>${details}</details>`);
      case "/policies":
        return res.end('<base href="http://127.0.0.1:1/other/"><a href="notice">Privacy Policy</a>');
      case "/privacy":
        return res.end(`<body><div id="banner"></div><h2>What information do we collect?</h2>
          <button aria-expanded="false" aria-controls="panel" onclick="this.setAttribute('aria-expanded','true')">Highlights</button>
          <div hidden id="panel"></div><script>
          document.body.append("Policy ".repeat(100));
          document.querySelector("button").addEventListener("click",()=>setTimeout(()=>document.querySelector("#banner").innerText="Welcome",50));
          </script></body>`);
      default: return res.writeHead(404).end();
    }
  });
  const browser = await openBrowser(t);
  const check = (path: string) => checkTerms(browser, [{kind: path === "/privacy" ? "Privacy policy" : "Policy directory", url: new URL(path, base)}]);
  const [banner] = await check("/privacy");
  const [policy] = await check("/legal");
  const rejected = await check("/policies");
  assert.equal(banner.expanded, false);
  assert(requests.includes("/en/notice"));
  assert(!requests.includes("/notice"));
  assert.deepEqual(rejected.map(doc => doc.kind), ["Policy directory"]);
  assert.deepEqual(policy.rules?.optional, ["phone"]);
  assert(!policy.findings?.some(f => f.action === "Sale"));
});


test("a linked signup timeout is a failed check even when first-visit traffic is clear", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url !== "/signup") res.end('<a href="/signup">Sign up</a>');
  });
  const output = await inspect(base);
  assert.match(output, /127\.0\.0\.1  \[REVIEW\]/);
  assert.match(output, /Signup page unavailable/);
});

test("multi-region checks reuse the policy and isolate the consent and collection notices", async t => {
  const paths: string[] = [];
  const base = await localSite(t, (req, res) => {
    paths.push(req.url!.split("?")[0]);
    switch (req.url) {
      case "/": return res.end('<a href="/signup">Sign up</a><a href="/terms">Terms</a>');
      case "/signup": return res.end(form + '<a href="/privacy">Privacy policy</a>' +
        '<section aria-label="Notice at Collection">We collect your email to provide access. We keep it for 30 days.</section>' +
        '<section aria-label="개인정보 수집 및 이용 동의">수집 항목: 이메일, 전화번호. 동의를 거부할 권리가 있습니다.</section>' +
        '<section hidden aria-label="Notice at Collection">We do not sell or share your personal information.</section>');
      case "/terms": return res.end("<p>Our legal basis is consent. We permanently delete data.</p>");
      case "/privacy": return res.end("<p>We collect email.</p><p>We retain data for two years.</p>" +
        "<p>Contact us by email at synthetic-value@example.test.</p><a href='/privacy/policy/'>Privacy</a>");
      case "/privacy/policy/": return res.end("<p>We collect your email to create an account.</p>");
      default: return res.writeHead(404).end();
    }
  });
  const output = await inspect(base, "--jurisdiction", "KR,EU,US-CA", "--explain");
  assert.deepEqual(paths.sort(), ["/", "/privacy", "/privacy/policy/", "/signup", "/terms"]);
  assert.match(output, /Data in consent notice +Art\. 15\(2\)2 +\[FOUND\]/);
  assert.match(output, /Refusal of consent +Art\. 15\(2\)4 +\[FOUND\]/);
  assert.match(output, /Processing purpose +Art\. 30\(1\)1 +\[FOUND\]/);
  assert.match(output, /Destruction method .*\[NOT FOUND\]/);
  assert.match(output, /Legal basis .*\[NOT FOUND\]/);
  assert.match(output, /Notice at collection .*\[FOUND\]/);
  assert.match(output, /Sale or sharing +11 CCR .* \[NOT FOUND\]/);
  assert.match(output, /Retention or criteria +11 CCR .* \[FOUND\]/);
  assert.match(output, /Source · Signup page/);
  assert.equal(output.match(/Official sources/g)?.length, 3);
});

test("skipping linked checks leaves a scoped inline policy usable and keeps ordinary text out", async t => {
  let extra = 0;
  const base = await localSite(t, (req, res) => {
    if (req.url !== "/") extra++;
    res.end('<section aria-label="Privacy policy">We collect your email to create an account.</section>' +
      '<p>We retain data for 10 years.</p><a href="/privacy">Privacy</a>');
  });
  const output = await inspect(base, "--jurisdiction=EU", "--no-check-terms");
  assert.equal(extra, 0);
  assert.match(output, /Processing purposes .*\[FOUND\]/);
  assert.match(output, /Retention or criteria .*\[NOT FOUND\]/);
  assert.doesNotMatch(output, /PIPA|CCPA|Official sources/);
});

test("regression: jurisdiction selection cannot hide an inline conflict behind a policy shell", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end(form + '<section aria-label="Privacy policy">' + details +
      '</section><a href="/privacy">Privacy</a>');
    if (req.url === "/privacy") return res.end('<p>We keep your information for 30 days.</p><a href="/privacy/policy/">Privacy policy</a>');
    return res.writeHead(404).end();
  });
  const plain = await inspect(base);
  const assessed = await inspect(base, "--jurisdiction", "KR,EU,US-CA");
  for (const output of [plain, assessed]) {
    assert.match(output, /127\.0\.0\.1  \[HIGH\]/);
    assert.match(output, /Phone +Required +Optional at signup +\[HIGH\]/);
    assert.match(output, /Policy +· Current page/);
    assert.match(output, /Privacy policy · .*Unavailable/);
  }
  assert.match(assessed, /Retention or criteria .*\[FOUND\]/);
});

test("regression: deeply nested request data makes the report incomplete", async t => {
  let received = false;
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end('<script>let data = {email:"synthetic-value"};' +
      'for(let i=0;i<8;i++) data={data};fetch("/send",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(data)})</script>');
    req.on("data", () => { received = true; });
    return req.on("end", () => res.end());
  });
  const output = await inspect(base);
  assert(received);
  assert.match(output, /127\.0\.0\.1  \[REVIEW\]/);
  assert.match(output, /nesting limit/i);
});

test("regression: failed signup policy falls back to the home link exactly once", async t => {
  const paths: string[] = [];
  const base = await localSite(t, (req, res) => {
    paths.push(req.url!);
    if (req.url === "/") return res.end('<a href="/signup">Sign up</a><a href="/privacy">Privacy policy</a>');
    if (req.url === "/signup") return res.end(form + '<a href="/signup/privacy">Privacy policy</a>');
    if (req.url === "/privacy") return res.end(details);
    return res.writeHead(404).end();
  });
  const output = await inspect(base);
  assert.deepEqual(paths.sort(), ["/", "/privacy", "/signup", "/signup/privacy"]);
  assert.match(output, /Phone +Required +Optional at signup +\[HIGH\]/);
  assert.match(output, /Privacy policy · .*Unavailable/);
});

test("regression: unrecognized inline controls do not suppress a real signup link", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end('<form aria-label="Sign up"><input name="opaque"></form><a href="/signup">Sign up</a>');
    return res.end(form);
  });
  const output = await inspect(base);
  assert.match(output, /Phone +Required/);
  assert.match(output, /Email +Required/);
});

test("regression: signup notices and privacy link survive an unrecognized form", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end('<a href="/signup">Sign up</a>');
    if (req.url === "/signup") return res.end('<form aria-label="Sign up"><input autocomplete="one-time-code"></form>' +
      '<section aria-label="Notice at Collection">We collect your email to provide services.</section><a href="/privacy">Privacy</a>');
    return res.end("<p>We retain your data for 30 days.</p>");
  });
  const output = await inspect(base, "--jurisdiction", "US-CA,EU");
  assert.match(output, /No recognizable signup form/);
  assert.match(output, /Notice at collection .*\[FOUND\]/);
  assert.match(output, /Retention or criteria .*\[FOUND\]/);
  assert.match(output, /127\.0\.0\.1  \[REVIEW\]/);
});

test("a successful signup policy takes precedence and a shared failing URL is not retried", async t => {
  const paths: string[] = [];
  const base = await localSite(t, (req, res) => {
    paths.push(req.url!);
    switch (req.url) {
      case "/":
        return res.end('<a href="/signup">Sign up</a><a href="/privacy">Privacy policy</a>');
      case "/shared":
        return res.end('<a href="/signup">Sign up</a><a href="/privacy-policy">Privacy policy</a>');
      case "/signup":
        return res.end(form + '<a href="/privacy-policy">Privacy policy</a>');
      case "/privacy-policy":
        return paths.includes("/shared") ? res.writeHead(404).end() : res.end(details);
      default:
        return res.writeHead(404).end();
    }
  });
  const successful = await inspect(base, "--jurisdiction", "EU");
  assert.deepEqual(paths, ["/", "/signup", "/privacy-policy"]);
  assert.match(successful, /Phone +Required +Optional at signup +\[HIGH\]/);
  paths.length = 0;
  const failed = await inspect(base + "/shared");
  assert.deepEqual(paths, ["/shared", "/signup", "/privacy-policy"]);
  assert.match(failed, /Privacy policy · .*Unavailable/);
});

test("discovery: a combined terms link can lead to a separate policy, even with governing law", async t => {
  const paths: string[] = [];
  const base = await localSite(t, (req, res) => {
    paths.push(req.url!);
    if (req.url === "/") return res.end(form + '<a href="/terms">Privacy &amp; terms</a>');
    if (req.url === "/terms") return res.end('<p>These terms are governed by the laws of Canada.</p>' +
      '<a href="/privacy">Privacy policy</a><a href="/privacy">Privacy policy</a>');
    return res.end(details + "<p>We retain emails for 12 months.</p>");
  });
  const output = await inspect(base, "--jurisdiction", "EU");
  assert.deepEqual(paths, ["/", "/terms", "/privacy"]);
  assert.match(output, /Phone +Required +Optional at signup +\[HIGH\]/);
  assert.match(output, /Governing law: Canada/);
  assert.match(output, /Retention or criteria .*\[FOUND\]/);
});

test("discovery: mixed legal pages isolate the privacy section from navigation, terms and footer", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end(form + '<a href="/legal/">Terms &amp; Privacy Policy</a>');
    return res.end('<nav><a href="#privacy">Privacy Policy</a></nav><h2>Terms of Service</h2>' +
      '<p>Our legal basis is consent. At signup we require a phone number.</p>' +
      '<h2 id="privacy">Privacy Policy</h2>' + details + '<h3>Retention</h3><p>We store data for one year.</p>' +
      '<h2>Other terms</h2><p>Our legal basis is consent.</p>');
  });
  const output = await inspect(base, "--jurisdiction", "EU");
  assert.match(output, /Phone +Required +Optional at signup +\[HIGH\]/);
  assert.match(output, /Retention or criteria .*\[FOUND\]/);
  assert.match(output, /Legal basis .*\[NOT FOUND\]/);
});

test("discovery: Korean definition lists survive inert HTML parsing", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end('<a href="/page/javascript;">개인정보처리방침</a>' +
      '<a href="/policy/privacyPolicy/businessPrivacyPolicy">기업사이트 바로가기</a>');
    return res.end("<dl><dt>회원 가입 시</dt><dd>아이디, 비밀번호, 생년월일, 전화번호</dd><dt>배송 시</dt><dd>주소</dd></dl>");
  });
  const output = await inspect(base);
  assert.match(output, /At signup · username, phone, password, birth date/);
  assert.doesNotMatch(output, /At signup .*postal address/);
});

test("discovery: nested registration lists are isolated from other purposes in the same table cell", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end('<a href="/privacy">Privacy policy</a>');
    return res.end('<table><tr><th>수집하는 개인정보 항목</th><th>수집 및 이용 목적</th></tr>' +
      '<tr><td><dl><div><dt>회원 가입 시</dt><dd>아이디, 비밀번호, 휴대전화번호</dd></div>' +
      '<div><dt>결제 시</dt><dd>카드번호</dd></div></dl></td><td>회원 관리</td></tr>' +
      '<tr><td><div><strong>[교육회원 가입 시]</strong><p><strong>[필수]</strong>\n성별, 생년월일</p>' +
      '<div><strong>[선택]</strong><ul><li>이메일, 이름</li></ul></div>' +
      '<strong>[응시 시]</strong><p>[필수] 여권번호</p></div></td><td>회원가입</td></tr></table>');
  });
  const output = await inspect(base);
  assert.match(output, /At signup · username, phone, password/);
  assert.match(output, /At signup · birth date, gender/);
  assert.match(output, /At signup · name, email .*optional items/);
  assert.doesNotMatch(output, /At signup .*?(?:payment details|government ID)/);
});

test("discovery: meeting pages with a name field are not registration forms", async t => {
  const requested: string[] = [];
  const base = await localSite(t, (req, res) => {
    requested.push(req.url!);
    return res.end('<h1>Join a meeting</h1><form><input name="name"><button>Start meeting</button></form>' +
      '<a href="/join">Start a meeting</a>');
  });
  const output = await inspect(base);
  assert.deepEqual(requested, ["/"]);
  assert.doesNotMatch(output, /Signup form vs/);
});

test("explicit policy input runs on its own, with isolated requests and redacted paths", async t => {
  const seen: string[] = [];
  const base = await localSite(t, (req, res) => {
    seen.push(req.url!);
    res.end("<h1>Privacy notice</h1><p>When you join our service, we collect your email address to create your profile.</p>");
  });
  const output = await inspect(base + "/synthetic-value", "--policy-url", "--jurisdiction", "EU");
  assert.match(output, /Policy only/i);
  assert.match(output, /At signup · email/);
  assert.match(output, /Processing purposes .*\[FOUND\]/);
  assert.doesNotMatch(output, /HTTP responses by site|first visit|synthetic-value/);
  await assert.rejects(inspect(base + "/privacy?ref=synthetic-value", "--policy-url"));
  assert.deepEqual(seen, ["/synthetic-value"]);
});

test("an inaccessible policy is visible in assessment coverage without implying a clean result", async t => {
  const base = await localSite(t, (_req, res) => res.end("<p>No public legal links here.</p>"));
  const output = await inspect(base, "--jurisdiction", "EU");
  assert.match(output, /127\.0\.0\.1  \[REVIEW\]/);
  assert.match(output, /No readable privacy policy. No eligible policy link/);
  assert.match(output, /--policy-url/);
  assert.match(output, /Legal basis .*\[UNKNOWN\]/);
});

test("scripted policy navigation longer than a shell still waits for real content", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/") return res.end('<a href="/en/trust/privacy/privacy-statement/">Statement</a>');
    return res.end("<nav>" + "Navigation ".repeat(60) + "</nav><main></main>" +
      "<script>setTimeout(()=>document.querySelector('main').textContent='We keep account information for 30 days.',200)</script>");
  });
  const output = await inspect(base, "--jurisdiction", "EU");
  assert.match(output, /Retention or criteria .*\[FOUND\]/);
});

test("a privacy app may select a localized policy route, but unrelated history changes are ignored", async t => {
  for (const route of ["/policies/en/", "/account", "/policies/en/?token=synthetic"]) {
    const base = await localSite(t, (req, res) => {
      if (req.url === "/") return res.end('<a href="/policies/">Privacy Policy</a>');
      return res.end("<nav>Your personal data</nav><main></main>" +
        "<script>history.replaceState(null, '', '" + route + "');" +
        "setTimeout(()=>document.querySelector('main').textContent='We keep your data for 35 days.',350)</script>");
    });
    const output = await inspect(base, "--jurisdiction", "EU");
    assert.doesNotMatch(output, /synthetic/);
    if (route === "/policies/en/") assert.match(output, /Retention or criteria .*\[FOUND\]/);
    else {
      assert.match(output, /Retention or criteria .*\[UNKNOWN\]/);
      assert.match(output, /Policy unavailable or unrecognized/);
    }
  }
});

test("direct inspection fails closed on a blocked policy and keeps partial text distinct", async t => {
  const base = await localSite(t, (req, res) => {
    if (req.url === "/limited") return res.end("<p>Last updated February 15, 2025.</p>");
    return res.writeHead(403).end("synthetic-value");
  });
  await assert.rejects(inspect(base + "/synthetic-value", "--policy-url", "--jurisdiction", "EU"),
    (error: { code: number; stdout: string; stderr: string }) => {
      assert.equal(error.code, 1);
      assert.match(error.stdout, /No readable privacy policy/);
      assert.match(error.stdout, /Retention or criteria .*\[UNKNOWN\]/);
      assert.doesNotMatch(error.stdout + error.stderr, /synthetic-value|\[NOT FOUND\]/);
      return true;
    });
  const output = await inspect(base + "/limited", "--policy-url", "--jurisdiction", "EU,US-CA");
  assert.match(output, /Partial policy coverage/);
  assert.match(output, /Policy update date .*\[FOUND\]/);
  assert.match(output, /Retention or criteria .*\[UNKNOWN\]/);
});
