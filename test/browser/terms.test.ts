import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { promisify } from "node:util";
import test from "node:test";

test("a bare visit resolves a directory and scripted terms separately from first-visit traffic", async t => {
  const requests: string[] = [];
  const unexpected: string[] = [];
  const server = createServer((request, response) => {
    const path = request.url ?? "";
    if (path === "/favicon.ico") return response.writeHead(204).end();
    requests.push(path);
    if (request.method !== "GET" || request.headers.cookie || request.headers.referer) unexpected.push(path);
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    switch (path) {
      case "/":
        response.setHeader("Set-Cookie", "visit=private; Path=/");
        return response.end(`
          <form aria-label="Sign up"><input type="email" required><input type="tel" required></form>
          <p>When you register, we collect your phone number.</p>
          <a href="/policies?ref=private">Terms</a>
          <a href="/privacy/policy/?entry_point=private">Privacy Policy</a>
          <a href="/unknown?token=private">Terms</a>`);
      case "/policies":
        return response.end(`
          <a href="/legal/terms">Terms of Use</a>
          <a href="/privacy/policy/">Privacy</a>
          <a href="/other">Terms</a>`);
      case "/privacy/policy/":
        return response.end(`<p>When you register, we collect your name and email address.</p>
          <p>We do not sell your personal information.</p>
          <p>These terms are governed by the laws of Canada.</p>`);
      case "/legal/terms":
        return response.end(`<!doctype html><body>
          <script>
            fetch('/unexpected', { method: 'POST' }).catch(() => {});
            document.cookie = "newcookie=private; Max-Age=300";
            localStorage.setItem("test", "1");
            document.body.innerText = "With your consent, we may share precise location with advertisers. " +
              "When you register, we collect your phone number. " +
              "The courts in Vancouver have jurisdiction over disputes. " + "Terms ".repeat(100);
          </script>
          <img src="/pixel">
          <a href="/terms">Terms</a>`);
      default:
        unexpected.push(path);
        return response.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); });
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port;
  const run = async (...flags: string[]) => {
    const { stdout } = await promisify(execFile)(process.execPath, ["src/privacy.ts", ...flags, base], { timeout: 30000 });
    return stdout;
  };
  const first = await run("--no-check-terms");
  assert.deepEqual(requests, ["/"]);
  assert.match(first, /Linked documents skipped/);
  requests.length = 0;
  const automatic = await run();
  assert.deepEqual(unexpected, []);
  assert.deepEqual(requests.sort(), ["/", "/legal/terms", "/legal/terms", "/policies", "/privacy/policy/"]);
  const observed = (report: string) => report.split("HTTP responses by site")[1].split("Jurisdiction")[0];
  assert.equal(observed(automatic), observed(first));
  assert.doesNotMatch(first, /no collection match|advertisers/i);
  assert.match(first, /Phone +Required +Check skipped +\[UNKNOWN\]/);
  assert.match(automatic, /Phone +Required +No collection match +\[REVIEW\]/);
  assert.match(automatic, /Email +Required +Listed at signup +\[MATCH\]/);
  assert.match(automatic, /Name +Not shown +Listed at signup +\[INFO\]/);
  assert.match(automatic, /Privacy policy · .*\n +\[REVIEW\] At signup · name, email/);
  assert.match(automatic, /Terms of service · .*\n +\[HIGH\] Sharing · precise location → advertisers \(possible, with consent\)/);
  assert.doesNotMatch(automatic, /\[HIGH\] Sale/);
  assert.match(automatic, /Governing law: Canada/);
  assert.match(automatic, /Courts \/ venue: Vancouver/);
  assert.doesNotMatch(automatic, /private|--check-terms|run qc/);
});

test("only the linked privacy policy can expand a collection disclosure", async t => {
  const requests: string[] = [];
  const trap = '<button type="button" aria-expanded="false" onclick="fetch(\'/unexpected\')">Highlights</button>';
  const heading = "<h2>What information do we collect?</h2>";
  const server = createServer((request, response) => {
    if (request.url === "/favicon.ico") return response.writeHead(204).end();
    requests.push(request.method + " " + request.url);
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    switch (request.url) {
      case "/":
        return response.end(`
          <form aria-label="Sign up">
            <input aria-label="First name" required><input aria-label="Last name" required>
            <input aria-label="Email or phone" required><input autocomplete="bday" type="date" required>
            <input type="password" required>
          </form>
          ${heading}${trap}
          <a href="/privacy">Privacy policy</a><a href="/terms">Terms</a>`);
      case "/terms":
        return response.end(`${heading}${trap}<script>document.body.append("Terms ".repeat(100))</script>`);
      case "/privacy":
        return response.end(`
          <p>These terms are governed by the laws of Canada.</p>
          <p>Information you provide, such as your name.</p>
          <p>${"Privacy notice. ".repeat(40)}</p>
          <h2>How do we use cookies?</h2>${trap}
          ${heading}<form>${trap}</form><div role="dialog">${trap}</div>
          <div hidden>${trap}</div>
          <h3><div role="button" tabindex="0" id="open" aria-expanded="false">Highlights</div></h3>
          <div id="panel" hidden></div>
          <script>
            document.getElementById("open").onclick = function () {
              this.setAttribute("aria-expanded", "true");
              fetch("/unexpected", { method: "POST" }).catch(() => {});
              setTimeout(() => {
                const panel = document.getElementById("panel");
                panel.hidden = false;
                panel.innerText = "Details you give us when you sign up, like your email address, phone number or age.";
              }, 100);
            }
          </script>`);
      default:
        return response.writeHead(404).end();
    }
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(() => { server.close(); });
  const address = server.address();
  assert(address && typeof address !== "string");
  const base = "http://127.0.0.1:" + address.port;
  const { stdout } = await promisify(execFile)(process.execPath, ["src/privacy.ts", base], { timeout: 30000 });
  assert.deepEqual(requests.sort(), ["GET /", "GET /privacy", "GET /privacy", "GET /terms", "GET /terms"]);
  assert.match(stdout, /Privacy policy · .*collection section expanded/);
  assert.match(stdout, /At signup · email, phone, age \(examples\)/);
  assert.match(stdout, /First name +Required +Name listed, timing unclear +\[REVIEW\]/);
  assert.match(stdout, /Last name +Required +Name listed, timing unclear +\[REVIEW\]/);
  assert.match(stdout, /Email or phone +Required +Examples only, requirement unclear +\[REVIEW\]/);
  assert.match(stdout, /Birth date +Required +Age only \(less specific\) +\[REVIEW\]/);
  assert.match(stdout, /Password +Required +Not in signup examples +\[REVIEW\]/);
  assert.match(stdout, /Governing law: Canada/);
  assert.doesNotMatch(stdout, /Signup collection: Unknown|no collection match|\[HIGH\]/i);
});
