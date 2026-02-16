import fs from "node:fs";
import path from "node:path";
import chalk from "chalk";

chalk.level = 3;

const COLORS = {
  ERROR: chalk.red,
  WARN: chalk.yellow,
  AGENT: chalk.cyan,
  GAME: chalk.magenta,
  INFO: chalk.gray,
  ENGINE: chalk.green
};

function stamp() {
  return new Date().toISOString().replace("T", " ").slice(0, 19);
}

export class Logger {
  constructor(logsDir) {
    fs.mkdirSync(logsDir, { recursive: true });
    const file = path.join(logsDir, `run-${new Date().toISOString().replace(/[:.]/g, "-")}.log`);
    this.stream = fs.createWriteStream(file, { flags: "a" });
    this.stream.on("error", () => {});
  }

  line(level, text) {
    const plain = `[${stamp()}] [${level}] ${text}`;
    this.stream.write(`${plain}\n`);
    const colorFn = COLORS[level] || chalk.white;
    console.log(colorFn(plain));
  }

  info(text) { this.line("INFO", text); }
  warn(text) { this.line("WARN", text); }
  error(text) { this.line("ERROR", text); }
  game(text) { this.line("GAME", text); }
  engine(text) { this.line("ENGINE", text); }

  debug(text) {
    const plain = `[${stamp()}] [DEBUG] ${text}`;
    this.stream.write(`${plain}\n`);
  }

  close() {
    this.stream.end();
  }
}
