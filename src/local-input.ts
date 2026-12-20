import { closeSync, fstatSync, openSync, readSync } from "node:fs";

// Both tools need the complete input to parse it. Check regular files before
// allocating and enforce the same byte limit on streams and growing files.
export function readLimited(input: string | 0, limitMiB: number): Buffer | null {
  const limit = limitMiB * 1024 * 1024;
  const fd = input === 0 ? input : openSync(input, "r");
  try {
    const stat = fstatSync(fd);
    if (stat.isFile() && stat.size > limit) return null;
    const chunks: Buffer[] = [];
    let size = 0;
    while (size <= limit) {
      const chunk = Buffer.allocUnsafe(Math.min(64 * 1024, limit + 1 - size));
      let filled = 0;
      while (filled < chunk.length) {
        const count = readSync(fd, chunk, filled, chunk.length - filled, null);
        if (!count) {
          chunks.push(chunk.subarray(0, filled));
          return Buffer.concat(chunks, size + filled);
        }
        filled += count;
      }
      chunks.push(chunk);
      size += filled;
    }
    return null;
  } finally {
    if (input !== 0) closeSync(fd);
  }
}
