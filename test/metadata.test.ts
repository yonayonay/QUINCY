import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, truncateSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const cli = fileURLToPath(new URL("../src/metadata.ts", import.meta.url));

function run(...args: string[]) {
  return spawnSync(process.execPath, [cli, ...args], { encoding: "utf8" });
}

test("the demo compares pixels and reports the EXIF values read from the fixture", () => {
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /38400 decoded pixels match/);
  assert.match(result.stdout, /216 extra bytes/);
  assert.match(result.stdout, /GPS coordinates\s+Not found\s+-12\.5000, -140\.7500/);
  assert.match(result.stdout, /Camera clock\s+Not found\s+2025:05:04 09:41:00/);
  assert.match(result.stdout, /Camera model\s+Not found\s+Quincy DemoCam/);
});

test("local inspection reports tag presence and keeps the values out of the output", () => {
  for (const [filename, status] of [["plain", "Not found"], ["tagged", "Detected"]]) {
    const result = run(`examples/metadata/${filename}.jpg`);
    assert.equal(result.status, 0, result.stderr);
    for (const label of ["GPS coordinates", "Camera clock", "Camera model"]) {
      assert.match(result.stdout, new RegExp(`${label}\\s+${status}`));
    }
    assert.doesNotMatch(result.stdout + result.stderr, /-12\.5|-140\.75|09:41|DemoCam/);
  }
});

test("a non-JPEG input produces an error and no metadata report", () => {
  const result = run("examples/profile.har");
  assert.equal(result.status, 1);
  assert.equal(result.stdout, "");
  assert.match(result.stderr, /readable local JPEG/);
});

test("distinguishes incomplete GPS, unreadable EXIF and an oversized JPEG without leaking values", t => {
  const directory = mkdtempSync(join(tmpdir(), "quincy-exif-"));
  t.after(() => rmSync(directory, { recursive: true, force: true }));
  const path = join(directory, "synthetic-value.jpg");
  const original = readFileSync("examples/metadata/tagged.jpg");
  // The demo has a big-endian TIFF with the GPS pointer in the third IFD entry.
  const tiff = original.indexOf("Exif") + 6;
  const gps = tiff + original.readUInt32BE(tiff + 42);
  const check = (bytes: Buffer, size?: number) => {
    writeFileSync(path, bytes);
    if (size) truncateSync(path, size);
    const result = run(path);
    assert(!/synthetic-value|-12\.5|-140\.75|09:41|DemoCam/.test(result.stdout + result.stderr));
    return result;
  };
  for (const offset of [gps + 38, gps + 58]) {
    const partial = Buffer.from(original);
    if (offset === gps + 38) partial.writeUInt16BE(255, offset); // Unknown tag instead of longitude
    else partial.writeUInt32BE(0, offset); // Invalid latitude denominator
    const result = check(partial);
    assert.equal(result.status, 0);
    assert.match(result.stdout, /GPS coordinates\s+Incomplete/);
    assert.match(result.stdout, /Camera model\s+Detected/);
  }
  const damaged = Buffer.from(original);
  damaged.writeUInt32BE(0xffff, tiff + 42);
  const failed = check(damaged);
  assert.equal(failed.status, 1);
  assert.equal(failed.stdout, "");
  assert.match(failed.stderr, /EXIF/);
  const large = check(original, 32 * 1024 * 1024 + 1);
  assert.equal(large.status, 1);
  assert.equal(large.stdout, "");
  assert.match(large.stderr, /32 MiB/);
});
