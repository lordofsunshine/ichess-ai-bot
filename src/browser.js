import fs from "node:fs";
import { chromium } from "playwright";
import { clamp, asInt } from "./utils.js";

const BOARD_SEL = "#chess-board-acboard";
const SQ = 80;
const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

function squareCenter(file, rank) {
  const col = FILES.indexOf(file);
  const row = 8 - rank;
  return { x: col * SQ + SQ / 2, y: row * SQ + SQ / 2 };
}

function buildSquareMap() {
  const map = {};
  for (const f of FILES) {
    for (let r = 1; r <= 8; r++) {
      map[`${f}${r}`] = squareCenter(f, r);
    }
  }
  return map;
}

export class ChessSession {
  constructor(config, logger, gameIndex) {
    this.config = config;
    this.logger = logger;
    this.gameIndex = gameIndex;
    this.browser = null;
    this.context = null;
    this.page = null;
    this.boardRect = null;
    this.sqMap = buildSquareMap();
  }

  async open() {
    this.browser = await chromium.launch({
      headless: this.config.browser.headless,
      slowMo: this.config.browser.slowMo
    });
    this.context = await this.browser.newContext({
      viewport: this.config.browser.viewport
    });
    this.page = await this.context.newPage();
    this.page.on("crash", () => this.logger.error("Page crashed"));

    await this.page.goto("https://ichess.com/", {
      waitUntil: "domcontentloaded",
      timeout: 60000
    });
    await this.page.waitForTimeout(800);
    await this.#dismissLevel();
    await this.page.waitForTimeout(400);
    await this.#grabBoard();
  }

  async #dismissLevel() {
    try {
      await this.page.evaluate(() => {
        if (typeof set_level === "function") set_level(0);
      });
      this.logger.info("Level set: Easy");
    } catch {
      try {
        const btn = this.page.locator("button.butn", { hasText: "Easy" });
        await btn.first().click({ timeout: 2000 });
        this.logger.info("Level clicked: Easy");
      } catch {
        this.logger.warn("Could not dismiss level modal");
      }
    }
  }

  async #grabBoard() {
    try {
      this.boardRect = await this.page.evaluate((sel) => {
        const el = document.querySelector(sel);
        if (!el) return null;
        const r = el.getBoundingClientRect();
        return { left: r.left, top: r.top, width: r.width, height: r.height };
      }, BOARD_SEL);
      if (this.boardRect) {
        this.logger.info(
          `Board: ${Math.round(this.boardRect.left)},${Math.round(this.boardRect.top)} ` +
          `${Math.round(this.boardRect.width)}x${Math.round(this.boardRect.height)}`
        );
      }
    } catch {
      this.logger.warn("Board rect not found");
    }
  }

  async close() {
    try { await this.context?.close(); } catch {}
    try { await this.browser?.close(); } catch {}
    this.page = null;
    this.context = null;
    this.browser = null;
  }

  async snapshot() {
    const data = await this.page.evaluate(() => {
      if (typeof bob === "undefined") {
        return { fen: null, turn: "unknown", gameState: 0, statusText: "" };
      }
      const fen = typeof bob.encode_fen === "function" ? bob.encode_fen() : null;
      const turn = bob.cur_to_move === "w" ? "white" : bob.cur_to_move === "b" ? "black" : "unknown";
      const gs = typeof game_state !== "undefined" ? game_state : 0;
      const inCheck = bob.b_in_check === 1 || bob.b_in_check === true;
      const isCheckmate = bob.b_checkmate === 1 || bob.b_checkmate === true;
      const isStalemate = bob.b_stalemate === 1 || bob.b_stalemate === true;
      const statusEl = document.querySelector("#status");
      const statusText = statusEl ? statusEl.innerText.trim().slice(0, 100) : "";
      return { fen, turn, gameState: gs, inCheck, isCheckmate, isStalemate, statusText };
    });

    let stateHint = "ongoing";
    if (data.isCheckmate) {
      stateHint = data.turn === "black" ? "win" : "loss";
    } else if (data.isStalemate) {
      stateHint = "draw";
    } else if (data.statusText) {
      const low = data.statusText.toLowerCase();
      if (/you win|you won/.test(low)) stateHint = "win";
      else if (/you lose|you lost|game over/.test(low)) stateHint = "loss";
      else if (/stalemate|draw/.test(low)) stateHint = "draw";
    }

    return { ...data, stateHint };
  }

  squareToPage(sq) {
    const local = this.sqMap[sq.toLowerCase()];
    if (!local || !this.boardRect) return null;
    return {
      x: Math.round(this.boardRect.left + local.x),
      y: Math.round(this.boardRect.top + local.y)
    };
  }

  async execute(action) {
    try {
      const page = this.page;

      if (action.action === "click_square") {
        const sq = String(action.square || "").toLowerCase().trim();
        const pt = this.squareToPage(sq);
        if (!pt) return { ok: false, detail: `Bad square: ${sq}` };
        await page.mouse.click(pt.x, pt.y, { delay: 30 });
        return { ok: true, detail: `clicked ${sq} (${pt.x},${pt.y})` };
      }

      if (action.action === "new_game") {
        try {
          await page.evaluate(() => {
            if (typeof new_game === "function") new_game();
          });
        } catch {
          try {
            await page.locator("#new_game_button").first().click({ timeout: 3000 });
          } catch {}
        }
        await page.waitForTimeout(400);
        await this.#dismissLevel();
        await page.waitForTimeout(400);
        await this.#grabBoard();
        return { ok: true, detail: "new game started" };
      }

      if (action.action === "wait") {
        const ms = clamp(asInt(action.ms, 900), 300, 6000);
        await page.waitForTimeout(ms);
        return { ok: true, detail: `waited ${ms}ms` };
      }

      return { ok: false, detail: `Unknown action: ${action.action}` };
    } catch (error) {
      return { ok: false, detail: `Failed: ${error instanceof Error ? error.message : String(error)}` };
    }
  }
}
