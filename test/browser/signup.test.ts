import assert from "node:assert/strict";
import { execFile } from "node:child_process";
import { once } from "node:events";
import { createServer } from "node:http";
import test from "node:test";
import { promisify } from "node:util";

test("signup discovery keeps the login page, signup form and first-visit storage separate", async t => {
  const requests: string[] = [];
  const unexpected: string[] = [];
  const server = createServer((request, response) => {
    const path = request.url ?? "";
    if (path === "/favicon.ico") return response.writeHead(204).end();
    requests.push(path);
    if (request.method !== "GET" || (["/register", "/privacy"].includes(path) && (request.headers.cookie || request.headers.referer))) {
      unexpected.push(path);
    }
    response.setHeader("Content-Type", "text/html; charset=utf-8");
    switch (path) {
      case "/":
        response.setHeader("Set-Cookie", "visit=private; Path=/");
        return response.end(`
          <form id="login"><input type="email" required><input type="password" autocomplete="current-password"><button>Sign in</button></form>
          <a href="/signup?token=private">Sign up</a>
          <a href="/register?ref=private">Create account</a>
          <a href="/join">Join now</a>`);
      case "/register":
        return response.writeHead(302, { Location: "/registration/" }).end();
      case "/registration/":
        return response.end(`
          <link rel="stylesheet" href="/app.css">
          <a href="/privacy?ref=private">Privacy Policy</a>
          <form aria-label="Create account" action="/unexpected" method="post">
            <label>Email address <input type="email" value="private" required></label>
            <label for="nick">Nickname (optional)</label><input id="nick">
            <input aria-label="First name" aria-required="true">
            <select aria-label="Country"><option>Private choice</option></select>
            <textarea aria-label="Company" aria-describedby="hint"></textarea><span id="hint">Optional</span>
            <fieldset><legend>Gender</legend><input type="radio" name="gender" required><input type="radio" name="gender"></fieldset>
            <div role="combobox" aria-required="true" aria-label="Birth date">Date</div>
            <input type="tel" class="hidden" required><input type="password" disabled>
            <input name="passport" type="hidden"><input aria-label="Postal code" readonly>
            <button>Sign up</button>
          </form>
          <script>
            document.cookie = "newcookie=private; Max-Age=300";
            localStorage.setItem("key", "private");
            fetch("/unexpected", {method: "POST"}).catch(() => {});
          </script>`);
      case "/app.css":
        response.setHeader("Content-Type", "text/css");
        return response.end(".hidden { display: none }");
      case "/privacy":
        return response.end(`
          <p>When you create an account we collect your name, email address and username.</p>
          <p>At registration your gender is optional.</p>`);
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
  const first = await run("--no-check-signup");
  assert.match(first, /Linked signup page skipped/);
  assert.deepEqual(requests, ["/"]);
  requests.length = 0;
  const automatic = await run();
  assert.deepEqual(unexpected, []);
  assert.deepEqual(requests, ["/", "/register", "/registration/", "/app.css", "/privacy"]);
  const observed = (report: string) => report.split("HTTP responses by site")[1].split("Jurisdiction")[0];
  assert.equal(observed(automatic), observed(first));
  assert.match(automatic, /Form +· .*\/register/);
  assert.match(automatic, /Policy +· .*\/privacy/);
  assert.match(automatic, /127\.0\.0\.1  \[HIGH\]/);
  assert.match(automatic, /Field +Signup form +Privacy policy +Signal/);
  assert.match(automatic, /Gender +Required +Optional at signup +\[HIGH\]/);
  assert.match(automatic, /Birth date +Required +No collection match +\[REVIEW\]/);
  assert.match(automatic, /Organization +Optional +No collection match +\[REVIEW\]/);
  assert.match(automatic, /Country +Unknown +No collection match +\[REVIEW\]/);
  assert.match(automatic, /Email +Required +Listed at signup +\[MATCH\]/);
  assert.match(automatic, /First name +Required +Name listed at signup +\[MATCH\]/);
  assert.match(automatic, /Username +Optional +Listed at signup +\[MATCH\]/);
  assert.doesNotMatch(automatic, /private|phone|password|passport|postal code|token|Unrecognized controls/i);
});
