import { ChessSession } from "./browser.js";
import { bestMove } from "./chess.js";
import { sleep, cleanOldFiles } from "./utils.js";

function purgeOldFiles(config, logger) {
  const maxLogs = config.storage.maxLogFiles ?? 20;
  const removedLogs = cleanOldFiles(config.storage.logsDir, maxLogs, [".log"]);
  if (removedLogs > 0) logger.info(`Cleaned ${removedLogs} old log file(s)`);
}

function isMyTurn(state) {
  if (state.gameState === 2) return false;
  if (state.turn === "black") return false;
  if (state.turn === "white") return true;
  return false;
}

export async function runLoop(config, logger) {
  let running = true;
  let gameIndex = 0;
  let activeSession = null;

  const shutdown = async () => {
    if (!running) return;
    running = false;
    logger.warn("Stop signal received");
    if (activeSession) {
      try { await activeSession.close(); } catch {}
    }
  };

  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);

  while (running) {
    gameIndex += 1;
    purgeOldFiles(config, logger);

    logger.game(`Game ${gameIndex} starting`);

    const session = new ChessSession(config, logger, gameIndex);
    activeSession = session;

    try {
      await session.open();
    } catch (err) {
      logger.error(`Failed to open browser: ${err instanceof Error ? err.message : String(err)}`);
      activeSession = null;
      await sleep(config.loop.restartPauseMs);
      continue;
    }

    let restart = false;
    let stepIndex = 0;
    let stuckCount = 0;

    try {
      while (running && !restart && stepIndex < config.loop.maxStepsPerGame) {
        let state;
        try {
          state = await session.snapshot();
        } catch (err) {
          logger.warn(`Snapshot error: ${err instanceof Error ? err.message : String(err)}`);
          restart = true;
          break;
        }

        if (["win", "loss", "draw"].includes(state.stateHint)) {
          logger.game(`Game ${gameIndex} ended: ${state.stateHint}`);
          restart = true;
          break;
        }

        if (!isMyTurn(state)) {
          await sleep(400);
          continue;
        }

        stepIndex += 1;

        logger.debug(`FEN: ${state.fen}`);
        logger.debug(`Turn: ${state.turn}, gameState: ${state.gameState}`);

        const t0 = Date.now();
        const move = bestMove(state.fen, config.engine.depth);
        const elapsed = Date.now() - t0;

        if (!move) {
          logger.warn("Engine found no legal moves");
          restart = true;
          break;
        }

        logger.engine(`${move.from}->${move.to} (${elapsed}ms)`);

        const fenBefore = state.fen;
        const r1 = await session.execute({ action: "click_square", square: move.from });
        if (!r1.ok) {
          logger.warn(`Click source failed: ${r1.detail}`);
          stuckCount += 1;
          if (stuckCount >= 5) { restart = true; break; }
          await sleep(config.loop.actionDelayMs);
          continue;
        }

        await sleep(150);

        const r2 = await session.execute({ action: "click_square", square: move.to });
        if (!r2.ok) {
          logger.warn(`Click dest failed: ${r2.detail}`);
          stuckCount += 1;
          if (stuckCount >= 5) { restart = true; break; }
          await sleep(config.loop.actionDelayMs);
          continue;
        }

        await sleep(300);

        const afterState = await session.snapshot();
        if (afterState.fen === fenBefore) {
          logger.warn(`Move ${move.from}->${move.to} not accepted by site`);
          stuckCount += 1;
          if (stuckCount >= 5) {
            restart = true;
            logger.warn(`Game ${gameIndex} stuck (${stuckCount} errors). Restarting.`);
          }
          await sleep(config.loop.actionDelayMs);
          continue;
        }

        stuckCount = 0;
        logger.info(`Moved ${move.from}->${move.to}`);

        await sleep(config.loop.actionDelayMs);
      }

      if (stepIndex >= config.loop.maxStepsPerGame) {
        logger.warn(`Game ${gameIndex} reached max steps. Restarting.`);
      }
    } catch (error) {
      logger.error(`Loop error: ${error instanceof Error ? error.message : String(error)}`);
    } finally {
      try { await session.close(); } catch {}
      activeSession = null;
    }

    if (!running) break;

    logger.game(`Restarting in ${config.loop.restartPauseMs}ms`);
    await sleep(config.loop.restartPauseMs);
  }

  logger.info("Agent loop stopped");
}
