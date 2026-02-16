import fs from "node:fs";
import path from "node:path";

export function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

export function asInt(value, fallback = 0) {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.round(n);
}

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function cleanOldFiles(dir, maxFiles = 20, extensions = [".log"]) {
  if (!fs.existsSync(dir)) return 0;

  let entries;
  try {
    entries = fs.readdirSync(dir)
      .filter((f) => extensions.includes(path.extname(f).toLowerCase()))
      .map((f) => {
        const full = path.join(dir, f);
        try {
          const stat = fs.statSync(full);
          return { name: f, path: full, mtime: stat.mtimeMs };
        } catch {
          return null;
        }
      })
      .filter(Boolean);
  } catch {
    return 0;
  }

  if (entries.length <= maxFiles) return 0;

  entries.sort((a, b) => a.mtime - b.mtime);
  const toRemove = entries.slice(0, entries.length - maxFiles);

  let removed = 0;
  for (const entry of toRemove) {
    try {
      fs.unlinkSync(entry.path);
      removed += 1;
    } catch {}
  }

  return removed;
}
