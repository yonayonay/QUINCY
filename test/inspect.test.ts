import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";

function inspect(requests: unknown[]) {
  const input = JSON.stringify({ log: { entries: requests.map(request => ({ request })) } });
  return spawnSync(process.execPath, ["src/inspect.ts", "-"], { input, encoding: "utf8" });
}

test("limits HAR input before parsing or printing a report for a file or stdin", t => {
  const directory = mkdtempSync(join(tmpdir(), "quincy-har-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "synthetic-value.har");
  const archive = '{"log":{"entries":[]},"comment":"synthetic-value"}';
  const limit = 16 * 1024 * 1024;
  const input = archive.padEnd(limit + 1);
  writeFileSync(path, input);
  for (const file of [path, "-"]) {
    const result = spawnSync(process.execPath, ["src/inspect.ts", file], {
      input: file === "-" ? input : undefined, encoding: "utf8",
    });
    assert.equal(result.status, 1);
    assert.equal(result.stdout, "");
    assert.equal(result.stderr.trim(), "HAR input exceeds the 16 MiB limit.");
  }
  const boundary = spawnSync(process.execPath, ["src/inspect.ts", "-"], { input: input.slice(0, limit), encoding: "utf8" });
  assert.equal(boundary.status, 0);
});

test("reports captured field names without copying values or URL credentials and paths", () => {
  const result = inspect([{
    method: "POST",
    url: "https://alice:private@api.example.test/private-path?page=private-query",
    headers: [
      { name: "Authorization", value: "Bearer private-token" },
      { name: "Cookie", value: "sid=private-cookie; theme=private-theme" },
    ],
    queryString: [{ name: "page", value: "private-query" }],
    cookies: [{ name: "sid", value: "private-cookie" }],
    postData: { mimeType: "application/problem+json; charset=utf-8", text: '{"email":"private-body"}' },
  }]);
  assert.equal(result.status, 0, result.stderr);
  assert.deepEqual(JSON.parse(result.stdout), {
    requests: [{
      entry: 1, method: "POST", origin: "https://api.example.test",
      headers: ["authorization", "cookie"], cookies: ["sid", "theme"], query: ["page"],
      body: { format: "json", fields: ["email"] },
    }],
    skippedNonHttp: 0,
  });
  assert.equal(result.stderr, "");
});

test("handles form fields, unavailable body fields and non-HTTP entries", () => {
  const base = { method: "POST", url: "https://example.test/" };
  const result = inspect([
    { method: "GET", url: "data:text/plain,private" },
    { ...base, postData: { mimeType: "application/x-www-form-urlencoded", text: "q=private&q=second" } },
    { ...base, postData: { mimeType: "multipart/form-data", params: [{ name: "file", fileName: "private" }] } },
    { ...base, postData: { mimeType: "application/json", text: "private invalid JSON" } },
    base,
  ]);
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stdout + result.stderr, /private|second/);
  const output = JSON.parse(result.stdout);
  assert.equal(output.skippedNonHttp, 1);
  assert.deepEqual(output.requests.map((r: { entry: number; body: unknown }) => [r.entry, r.body]), [
    [2, { format: "form", fields: ["q"] }],
    [3, { format: "form", fields: ["file"] }],
    [4, { format: "json", fields: null }],
    [5, null],
  ]);
});

test("rejects a malformed request without echoing its contents or printing a partial report", () => {
  const result = inspect([
    { method: "GET", url: "https://example.test" },
    { method: "GET", url: "private-invalid-url" },
  ]);
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.equal(result.stderr.trim(), "Invalid request in HAR entry 2.");
});
