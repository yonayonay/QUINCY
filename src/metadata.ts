import { readFile } from "node:fs/promises";
import exifr from "exifr";
import jpeg from "jpeg-js";
import { readLimited } from "./local-input.ts";

const options = {
  pick: ["Model", "DateTimeOriginal", "GPSLatitude", "GPSLongitude", "GPSLatitudeRef", "GPSLongitudeRef"],
  reviveValues: false, // Preserve the camera's clock reading without assigning a time zone.
  silentErrors: false,
};

async function readFields(bytes: Buffer) {
  const tags: Record<string, unknown> = (await exifr.parse(bytes, options)) ?? {};
  const latitude = tags.latitude;
  const longitude = tags.longitude;
  let gps: string | undefined;
  if (typeof latitude === "number" && Math.abs(latitude) <= 90 &&
      typeof longitude === "number" && Math.abs(longitude) <= 180 &&
      (tags.GPSLatitudeRef === "N" || tags.GPSLatitudeRef === "S") &&
      (tags.GPSLongitudeRef === "E" || tags.GPSLongitudeRef === "W")) {
    gps = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
  } else if (tags.GPSLatitude !== undefined || tags.GPSLongitude !== undefined ||
      tags.GPSLatitudeRef !== undefined || tags.GPSLongitudeRef !== undefined) {
    gps = "Partial GPS tags";
  }
  return new Map<string, string | undefined>([
    ["GPS coordinates", gps],
    ["Camera clock", typeof tags.DateTimeOriginal === "string" ? tags.DateTimeOriginal : undefined],
    ["Camera model", typeof tags.Model === "string" ? tags.Model : undefined],
  ]);
}

async function demonstrate() {
  const folder = new URL("../examples/metadata/", import.meta.url);
  const [plain, tagged] = await Promise.all([
    readFile(new URL("plain.jpg", folder)),
    readFile(new URL("tagged.jpg", folder)),
  ]);
  const a = jpeg.decode(plain);
  const b = jpeg.decode(tagged);
  if (a.width !== b.width || a.height !== b.height || !a.data.equals(b.data)) {
    throw new Error("The example images have different pixels.");
  }
  const [plainFields, taggedFields] = await Promise.all([readFields(plain), readFields(tagged)]);

  console.log("What travels with a picture?");
  console.log(`Both JPEGs show the same envelope. All ${a.width * a.height} decoded pixels match.`);
  console.log(`The tagged copy carries ${tagged.length - plain.length} extra bytes.\n`);
  console.log("EXIF field".padEnd(20) + "plain.jpg".padEnd(16) + "tagged.jpg");
  for (const [label, value] of taggedFields) {
    console.log(label.padEnd(20) + (plainFields.get(label) ?? "Not found").padEnd(16) + (value ?? "Not found"));
  }
  console.log("\nImagine attaching the envelope to a public bug report. The tagged file gives");
  console.log("readers a point they can plot on a map, the camera's clock reading, and its model.");
  console.log("A photo library can use the same tags to organize pictures by place and time.");
  console.log("All tag values in this example are fictional.");
}

async function inspectPhoto(path: string) {
  const limit = 32;
  const bytes = readLimited(path, limit);
  if (!bytes) {
    console.error(`JPEG input exceeds the ${limit} MiB limit.`);
    process.exitCode = 1;
    return;
  }
  if (bytes[0] !== 0xff || bytes[1] !== 0xd8 || bytes[2] !== 0xff ||
      bytes.lastIndexOf(Buffer.from([0xff, 0xd9])) < 3) {
    throw new Error("Expected a JPEG.");
  }
  const fields = await readFields(bytes).catch(() => null);
  if (!fields) {
    console.error("Could not parse EXIF data in this JPEG.");
    process.exitCode = 1;
    return;
  }
  console.log("Selected EXIF fields in this JPEG");
  for (const [label, value] of fields) {
    const status = label === "GPS coordinates" && value === "Partial GPS tags" ? "Incomplete" :
      value ? "Detected" : "Not found";
    console.log(label.padEnd(20) + status);
  }
  console.log("\nThis check covers EXIF location, capture time, and camera model.");
}

const args = process.argv.slice(2);
const usage = "Usage: npm run metadata -- [photo.jpg]";
try {
  if (args.length === 0) await demonstrate();
  else if (args.length === 1 && args[0] === "--help") console.log(usage);
  else if (args.length === 1 && !args[0].startsWith("--")) await inspectPhoto(args[0]);
  else {
    console.error(usage);
    process.exitCode = 1;
  }
} catch {
  console.error(args.length ? "Could not inspect this file. Provide a readable local JPEG." :
    "Could not run the comparison. Check the two JPEGs under examples/metadata.");
  process.exitCode = 1;
}
