import fs from "node:fs";
import path from "node:path";
import { loadConfig } from "./config.js";
import { Logger } from "./logger.js";
import { runLoop } from "./runner.js";

async function main() {
  const config = loadConfig(process.cwd());

  fs.mkdirSync(path.resolve(config.storage.logsDir), { recursive: true });

  const logger = new Logger(config.storage.logsDir);

  try {
    logger.info("iChess engine agent started");
    logger.info(`Config source: ${config.__meta.configPath}`);
    logger.info(`Engine depth: ${config.engine.depth}`);

    await runLoop(config, logger);
  } catch (error) {
    const msg = error instanceof Error ? error.message : String(error);
    console.error(msg);
    process.exitCode = 1;
  } finally {
    logger.close();
  }
}

await main();
