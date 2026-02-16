import fs from "node:fs";
import path from "node:path";
import { z } from "zod";

const viewportSchema = z.object({
  width: z.number().int().positive(),
  height: z.number().int().positive()
});

const schema = z.object({
  browser: z.object({
    headless: z.boolean(),
    slowMo: z.number().int().nonnegative(),
    viewport: viewportSchema
  }),
  engine: z.object({
    depth: z.number().int().min(1).max(6).default(3)
  }),
  loop: z.object({
    maxStepsPerGame: z.number().int().positive(),
    actionDelayMs: z.number().int().nonnegative(),
    restartPauseMs: z.number().int().nonnegative()
  }),
  storage: z.object({
    logsDir: z.string().min(1),
    maxLogFiles: z.number().int().positive().default(20)
  })
});

export function loadConfig(cwd = process.cwd()) {
  const localPath = path.join(cwd, "config.local.json");
  const sharedPath = path.join(cwd, "config.json");
  const configPath = fs.existsSync(localPath) ? localPath : sharedPath;

  if (!fs.existsSync(configPath)) {
    throw new Error("Missing config file. Create config.json or config.local.json.");
  }

  const raw = fs.readFileSync(configPath, "utf8");
  const parsed = JSON.parse(raw);
  const result = schema.safeParse(parsed);

  if (!result.success) {
    const issues = result.error.issues
      .map((i) => `${i.path.join(".")}: ${i.message}`)
      .join("; ");
    throw new Error(`Invalid config: ${issues}`);
  }

  return {
    ...result.data,
    __meta: { configPath }
  };
}
