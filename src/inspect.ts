import { readLimited } from "./local-input.ts";

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === "object" && !Array.isArray(value);
}

function namedEntries(value: unknown): { name: string; value?: unknown }[] {
  if (value === undefined) return [];
  if (!Array.isArray(value)) throw new Error("Invalid field list");
  return value.map((entry: unknown) => {
    if (!isRecord(entry) || typeof entry.name !== "string") throw new Error("Invalid field name");
    return { name: entry.name, value: entry.value };
  });
}

function unique(names: Iterable<string>): string[] {
  return [...new Set(names)].sort();
}

function describeBody(body: unknown) {
  if (body === undefined) return null;
  if (!isRecord(body) || typeof body.mimeType !== "string") throw new Error("Invalid postData");
  const mediaType = body.mimeType.split(";", 1)[0].trim().toLowerCase();

  if (mediaType === "application/json" || mediaType.endsWith("+json")) {
    if (typeof body.text !== "string") return { format: "json", fields: null };
    try {
      const parsed: unknown = JSON.parse(body.text);
      return { format: "json", fields: isRecord(parsed) ? Object.keys(parsed).sort() : null };
    } catch {
      return { format: "json", fields: null };
    }
  }
  if (mediaType === "application/x-www-form-urlencoded" || mediaType === "multipart/form-data") {
    if (Array.isArray(body.params) && body.params.length > 0) {
      return { format: "form", fields: unique(namedEntries(body.params).map(field => field.name)) };
    }
    if (mediaType === "application/x-www-form-urlencoded" && typeof body.text === "string") {
      return { format: "form", fields: unique(new URLSearchParams(body.text).keys()) };
    }
    return { format: "form", fields: null };
  }
  return { format: "other", fields: null };
}

function describeRequest(request: unknown) {
  if (!isRecord(request) || typeof request.url !== "string" || typeof request.method !== "string") {
    throw new Error("Invalid request");
  }
  const url = new URL(request.url);
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const headers = namedEntries(request.headers);
  const cookieNames = namedEntries(request.cookies).map(cookie => cookie.name);
  for (const header of headers) {
    if (header.name.toLowerCase() !== "cookie" || typeof header.value !== "string") continue;
    for (const pair of header.value.split(";")) {
      const separator = pair.indexOf("=");
      if (separator > 0) cookieNames.push(pair.slice(0, separator).trim());
    }
  }
  const queryNames = namedEntries(request.queryString).map(field => field.name);
  return {
    method: request.method,
    origin: url.origin,
    headers: unique(headers.map(header => header.name.toLowerCase())),
    cookies: unique(cookieNames),
    query: unique([...url.searchParams.keys(), ...queryNames]),
    body: describeBody(request.postData),
  };
}

function report(archive: unknown) {
  if (!isRecord(archive) || !isRecord(archive.log) || !Array.isArray(archive.log.entries)) {
    throw new Error("Expected a HAR file with a log.entries array.");
  }
  const requests = [];
  let skippedNonHttp = 0;
  for (const [index, entry] of archive.log.entries.entries()) {
    try {
      const request = describeRequest(isRecord(entry) ? entry.request : undefined);
      if (request) requests.push({ entry: index + 1, ...request });
      else skippedNonHttp++;
    } catch {
      throw new Error(`Invalid request in HAR entry ${index + 1}.`);
    }
  }
  return { requests, skippedNonHttp };
}

function main(args: string[]) {
  const usage = "Usage: node src/inspect.ts <capture.har | ->";
  if (args.length === 1 && args[0] === "--help") return console.log(usage);
  if (args.length !== 1) throw new Error(usage);
  const limit = 16;
  let bytes;
  try {
    bytes = readLimited(args[0] === "-" ? 0 : args[0], limit);
  } catch {
    throw new Error("Could not read the input as a JSON file.");
  }
  if (!bytes) throw new Error(`HAR input exceeds the ${limit} MiB limit.`);
  let archive: unknown;
  try {
    const text = bytes.toString("utf8");
    archive = JSON.parse(text.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error("Could not read the input as a JSON file.");
  }
  console.log(JSON.stringify(report(archive), null, 2));
}

try {
  main(process.argv.slice(2));
} catch (error) {
  console.error(error instanceof Error ? error.message : "Could not inspect the archive.");
  process.exitCode = 1;
}
