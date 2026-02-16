const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

const KNIGHT_OFFSETS = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
const KING_OFFSETS   = [[-1,-1],[-1,0],[-1,1],[0,-1],[0,1],[1,-1],[1,0],[1,1]];
const BISHOP_DIRS    = [[-1,-1],[-1,1],[1,-1],[1,1]];
const ROOK_DIRS      = [[-1,0],[1,0],[0,-1],[0,1]];
const QUEEN_DIRS     = [...BISHOP_DIRS, ...ROOK_DIRS];

const SLIDES = { b: BISHOP_DIRS, r: ROOK_DIRS, q: QUEEN_DIRS };

const PIECE_VAL = { p: 100, n: 320, b: 330, r: 500, q: 900, k: 20000 };

const PST_PAWN = [
   0,  0,  0,  0,  0,  0,  0,  0,
  50, 50, 50, 50, 50, 50, 50, 50,
  10, 10, 20, 30, 30, 20, 10, 10,
   5,  5, 10, 25, 25, 10,  5,  5,
   0,  0,  0, 20, 20,  0,  0,  0,
   5, -5,-10,  0,  0,-10, -5,  5,
   5, 10, 10,-20,-20, 10, 10,  5,
   0,  0,  0,  0,  0,  0,  0,  0
];

const PST_KNIGHT = [
  -50,-40,-30,-30,-30,-30,-40,-50,
  -40,-20,  0,  0,  0,  0,-20,-40,
  -30,  0, 10, 15, 15, 10,  0,-30,
  -30,  5, 15, 20, 20, 15,  5,-30,
  -30,  0, 15, 20, 20, 15,  0,-30,
  -30,  5, 10, 15, 15, 10,  5,-30,
  -40,-20,  0,  5,  5,  0,-20,-40,
  -50,-40,-30,-30,-30,-30,-40,-50
];

const PST_BISHOP = [
  -20,-10,-10,-10,-10,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5, 10, 10,  5,  0,-10,
  -10,  5,  5, 10, 10,  5,  5,-10,
  -10,  0, 10, 10, 10, 10,  0,-10,
  -10, 10, 10, 10, 10, 10, 10,-10,
  -10,  5,  0,  0,  0,  0,  5,-10,
  -20,-10,-10,-10,-10,-10,-10,-20
];

const PST_ROOK = [
   0,  0,  0,  0,  0,  0,  0,  0,
   5, 10, 10, 10, 10, 10, 10,  5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
  -5,  0,  0,  0,  0,  0,  0, -5,
   0,  0,  0,  5,  5,  0,  0,  0
];

const PST_QUEEN = [
  -20,-10,-10, -5, -5,-10,-10,-20,
  -10,  0,  0,  0,  0,  0,  0,-10,
  -10,  0,  5,  5,  5,  5,  0,-10,
   -5,  0,  5,  5,  5,  5,  0, -5,
    0,  0,  5,  5,  5,  5,  0, -5,
  -10,  5,  5,  5,  5,  5,  0,-10,
  -10,  0,  5,  0,  0,  0,  0,-10,
  -20,-10,-10, -5, -5,-10,-10,-20
];

const PST_KING_MID = [
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -30,-40,-40,-50,-50,-40,-40,-30,
  -20,-30,-30,-40,-40,-30,-30,-20,
  -10,-20,-20,-20,-20,-20,-20,-10,
   20, 20,  0,  0,  0,  0, 20, 20,
   20, 30, 10,  0,  0, 10, 30, 20
];

const PST = { p: PST_PAWN, n: PST_KNIGHT, b: PST_BISHOP, r: PST_ROOK, q: PST_QUEEN, k: PST_KING_MID };

function inBounds(f, r) { return f >= 0 && f <= 7 && r >= 1 && r <= 8; }
function sqToCoords(sq) { return [FILES.indexOf(sq[0]), parseInt(sq[1])]; }
function coordsToSq(f, r) { return FILES[f] + r; }
function isUpper(ch) { return ch >= "A" && ch <= "Z"; }

function pstIndex(file, rank, white) {
  return white ? (8 - rank) * 8 + file : (rank - 1) * 8 + file;
}

function parseFen(fen) {
  if (!fen) return { pieces: {}, turn: "w", castling: "", ep: null };
  const parts = fen.split(" ");
  const rows = parts[0].split("/");
  const pieces = {};

  for (let rank = 0; rank < 8; rank++) {
    let file = 0;
    for (const ch of rows[rank]) {
      if (ch >= "1" && ch <= "8") {
        file += parseInt(ch);
      } else {
        pieces[FILES[file] + (8 - rank)] = ch;
        file++;
      }
    }
  }

  return {
    pieces,
    turn: parts[1] || "w",
    castling: parts[2] || "",
    ep: parts[3] && parts[3] !== "-" ? parts[3] : null
  };
}

function clonePieces(pieces) { return { ...pieces }; }

function findKing(pieces, side) {
  const k = side === "w" ? "K" : "k";
  for (const [sq, p] of Object.entries(pieces)) {
    if (p === k) return sq;
  }
  return null;
}

function isAttacked(pieces, sq, bySide) {
  const [tf, tr] = sqToCoords(sq);
  const enemy = bySide === "w" ? isUpper : (p) => !isUpper(p);

  for (const [df, dr] of KNIGHT_OFFSETS) {
    const nf = tf + df, nr = tr + dr;
    if (inBounds(nf, nr)) {
      const p = pieces[coordsToSq(nf, nr)];
      if (p && enemy(p) && p.toLowerCase() === "n") return true;
    }
  }

  for (const [df, dr] of KING_OFFSETS) {
    const nf = tf + df, nr = tr + dr;
    if (inBounds(nf, nr)) {
      const p = pieces[coordsToSq(nf, nr)];
      if (p && enemy(p) && p.toLowerCase() === "k") return true;
    }
  }

  for (const dirs of [BISHOP_DIRS, ROOK_DIRS]) {
    const isBishopDirs = dirs === BISHOP_DIRS;
    for (const [df, dr] of dirs) {
      let nf = tf + df, nr = tr + dr;
      while (inBounds(nf, nr)) {
        const dest = coordsToSq(nf, nr);
        const p = pieces[dest];
        if (p) {
          if (enemy(p)) {
            const lp = p.toLowerCase();
            if (lp === "q") return true;
            if (isBishopDirs && lp === "b") return true;
            if (!isBishopDirs && lp === "r") return true;
          }
          break;
        }
        nf += df;
        nr += dr;
      }
    }
  }

  const pawnDir = bySide === "w" ? 1 : -1;
  for (const df of [-1, 1]) {
    const pf = tf + df, pr = tr + pawnDir;
    if (inBounds(pf, pr)) {
      const p = pieces[coordsToSq(pf, pr)];
      if (p && enemy(p) && p.toLowerCase() === "p") return true;
    }
  }

  return false;
}

function generatePseudoLegal(pieces, turn, ep) {
  const moves = [];
  const friendly = turn === "w" ? isUpper : (p) => !isUpper(p);

  for (const [sq, piece] of Object.entries(pieces)) {
    if (!friendly(piece)) continue;
    const lower = piece.toLowerCase();
    const [f, r] = sqToCoords(sq);

    if (lower === "p") {
      const dir = turn === "w" ? 1 : -1;
      const startRank = turn === "w" ? 2 : 7;
      const promoRank = turn === "w" ? 8 : 1;
      const fwd1 = coordsToSq(f, r + dir);
      if (inBounds(f, r + dir) && !pieces[fwd1]) {
        if (r + dir === promoRank) {
          for (const pr of ["q", "r", "b", "n"]) moves.push([sq, fwd1, pr]);
        } else {
          moves.push([sq, fwd1]);
        }
        if (r === startRank) {
          const fwd2 = coordsToSq(f, r + 2 * dir);
          if (!pieces[fwd2]) moves.push([sq, fwd2]);
        }
      }
      for (const df of [-1, 1]) {
        if (!inBounds(f + df, r + dir)) continue;
        const cap = coordsToSq(f + df, r + dir);
        const isCapture = (pieces[cap] && !friendly(pieces[cap])) || (ep && cap === ep);
        if (isCapture) {
          if (r + dir === promoRank) {
            for (const pr of ["q", "r", "b", "n"]) moves.push([sq, cap, pr]);
          } else {
            moves.push([sq, cap]);
          }
        }
      }
    }

    if (lower === "n") {
      for (const [df, dr] of KNIGHT_OFFSETS) {
        const nf = f + df, nr = r + dr;
        if (!inBounds(nf, nr)) continue;
        const dest = coordsToSq(nf, nr);
        if (!pieces[dest] || !friendly(pieces[dest])) moves.push([sq, dest]);
      }
    }

    if (lower === "k") {
      for (const [df, dr] of KING_OFFSETS) {
        const nf = f + df, nr = r + dr;
        if (!inBounds(nf, nr)) continue;
        const dest = coordsToSq(nf, nr);
        if (!pieces[dest] || !friendly(pieces[dest])) moves.push([sq, dest]);
      }
    }

    if (lower === "b" || lower === "r" || lower === "q") {
      for (const [df, dr] of SLIDES[lower]) {
        let nf = f + df, nr = r + dr;
        while (inBounds(nf, nr)) {
          const dest = coordsToSq(nf, nr);
          if (pieces[dest]) {
            if (!friendly(pieces[dest])) moves.push([sq, dest]);
            break;
          }
          moves.push([sq, dest]);
          nf += df;
          nr += dr;
        }
      }
    }
  }

  return moves;
}

function addCastlingMoves(moves, pieces, turn, castling) {
  if (!castling) return;
  const rank = turn === "w" ? 1 : 8;
  const kingSq = `e${rank}`;
  const king = pieces[kingSq];
  if (!king || king.toLowerCase() !== "k") return;
  const enemy = turn === "w" ? "b" : "w";

  if (isAttacked(pieces, kingSq, enemy)) return;

  const kFlag = turn === "w" ? "K" : "k";
  if (castling.includes(kFlag)) {
    const f1 = `f${rank}`, g1 = `g${rank}`;
    if (!pieces[f1] && !pieces[g1]) {
      if (!isAttacked(pieces, f1, enemy) && !isAttacked(pieces, g1, enemy)) {
        moves.push([kingSq, g1]);
      }
    }
  }

  const qFlag = turn === "w" ? "Q" : "q";
  if (castling.includes(qFlag)) {
    const d1 = `d${rank}`, c1 = `c${rank}`, b1 = `b${rank}`;
    if (!pieces[d1] && !pieces[c1] && !pieces[b1]) {
      if (!isAttacked(pieces, d1, enemy) && !isAttacked(pieces, c1, enemy)) {
        moves.push([kingSq, c1]);
      }
    }
  }
}

function applyMove(pieces, move, turn, ep) {
  const sim = clonePieces(pieces);
  const [from, to, promo] = move;
  const movingPiece = sim[from];
  delete sim[from];

  if (promo) {
    sim[to] = turn === "w" ? promo.toUpperCase() : promo.toLowerCase();
  } else {
    sim[to] = movingPiece;
  }

  if (movingPiece.toLowerCase() === "p" && to === ep) {
    delete sim[to[0] + from[1]];
  }

  if (movingPiece.toLowerCase() === "k") {
    const [ff] = sqToCoords(from);
    const [tf] = sqToCoords(to);
    if (Math.abs(tf - ff) === 2) {
      const rank = from[1];
      if (tf > ff) {
        delete sim[`h${rank}`];
        sim[`f${rank}`] = turn === "w" ? "R" : "r";
      } else {
        delete sim[`a${rank}`];
        sim[`d${rank}`] = turn === "w" ? "R" : "r";
      }
    }
  }

  return sim;
}

function filterLegal(pseudoMoves, pieces, turn, ep) {
  const enemy = turn === "w" ? "b" : "w";
  const legal = [];

  for (const move of pseudoMoves) {
    const sim = applyMove(pieces, move, turn, ep);
    const kingSq = findKing(sim, turn);
    if (!kingSq) continue;
    if (isAttacked(sim, kingSq, enemy)) continue;
    legal.push(move);
  }

  return legal;
}

function getLegalMoves(pieces, turn, castling, ep) {
  const pseudo = generatePseudoLegal(pieces, turn, ep);
  addCastlingMoves(pseudo, pieces, turn, castling);
  return filterLegal(pseudo, pieces, turn, ep);
}

function updateCastling(castling, from, to, piece) {
  let c = castling;
  if (piece === "K") c = c.replace("K", "").replace("Q", "");
  if (piece === "k") c = c.replace("k", "").replace("q", "");
  if (from === "a1" || to === "a1") c = c.replace("Q", "");
  if (from === "h1" || to === "h1") c = c.replace("K", "");
  if (from === "a8" || to === "a8") c = c.replace("q", "");
  if (from === "h8" || to === "h8") c = c.replace("k", "");
  return c || "-";
}

function evaluate(pieces) {
  let score = 0;
  for (const [sq, piece] of Object.entries(pieces)) {
    const lower = piece.toLowerCase();
    const white = isUpper(piece);
    const val = PIECE_VAL[lower] || 0;
    const [f, r] = sqToCoords(sq);
    const table = PST[lower];
    const positional = table ? table[pstIndex(f, r, white)] : 0;
    score += white ? (val + positional) : -(val + positional);
  }
  return score;
}

function orderMoves(moves, pieces) {
  return moves.slice().sort((a, b) => {
    let sa = 0, sb = 0;
    const capA = pieces[a[1]];
    const capB = pieces[b[1]];
    if (capA) sa += PIECE_VAL[capA.toLowerCase()] || 0;
    if (capB) sb += PIECE_VAL[capB.toLowerCase()] || 0;
    if (a[2]) sa += 800;
    if (b[2]) sb += 800;
    return sb - sa;
  });
}

function minimax(pieces, turn, castling, ep, depth, alpha, beta, maximizing) {
  const moves = getLegalMoves(pieces, turn, castling, ep);

  if (moves.length === 0) {
    const kingSq = findKing(pieces, turn);
    const enemy = turn === "w" ? "b" : "w";
    if (kingSq && isAttacked(pieces, kingSq, enemy)) {
      return maximizing ? -99999 + (4 - depth) : 99999 - (4 - depth);
    }
    return 0;
  }

  if (depth === 0) return evaluate(pieces);

  const ordered = orderMoves(moves, pieces);
  const nextTurn = turn === "w" ? "b" : "w";

  if (maximizing) {
    let best = -Infinity;
    for (const move of ordered) {
      const sim = applyMove(pieces, move, turn, ep);
      const nc = updateCastling(castling, move[0], move[1], pieces[move[0]]);
      let ne = null;
      if (pieces[move[0]]?.toLowerCase() === "p") {
        const [, fr] = sqToCoords(move[0]);
        const [, tr] = sqToCoords(move[1]);
        if (Math.abs(tr - fr) === 2) ne = move[0][0] + ((fr + tr) / 2);
      }
      const val = minimax(sim, nextTurn, nc, ne, depth - 1, alpha, beta, false);
      if (val > best) best = val;
      if (val > alpha) alpha = val;
      if (beta <= alpha) break;
    }
    return best;
  }

  let best = Infinity;
  for (const move of ordered) {
    const sim = applyMove(pieces, move, turn, ep);
    const nc = updateCastling(castling, move[0], move[1], pieces[move[0]]);
    let ne = null;
    if (pieces[move[0]]?.toLowerCase() === "p") {
      const [, fr] = sqToCoords(move[0]);
      const [, tr] = sqToCoords(move[1]);
      if (Math.abs(tr - fr) === 2) ne = move[0][0] + ((fr + tr) / 2);
    }
    const val = minimax(sim, nextTurn, nc, ne, depth - 1, alpha, beta, true);
    if (val < best) best = val;
    if (val < beta) beta = val;
    if (beta <= alpha) break;
  }
  return best;
}

export function bestMove(fen, depth = 3) {
  const { pieces, turn, castling, ep } = parseFen(fen);
  const moves = getLegalMoves(pieces, turn, castling, ep);

  if (moves.length === 0) return null;
  if (moves.length === 1) return { from: moves[0][0], to: moves[0][1] };

  const maximizing = turn === "w";
  const ordered = orderMoves(moves, pieces);
  const nextTurn = turn === "w" ? "b" : "w";

  let bestVal = maximizing ? -Infinity : Infinity;
  let bestMv = ordered[0];

  for (const move of ordered) {
    const sim = applyMove(pieces, move, turn, ep);
    const nc = updateCastling(castling, move[0], move[1], pieces[move[0]]);
    let ne = null;
    if (pieces[move[0]]?.toLowerCase() === "p") {
      const [, fr] = sqToCoords(move[0]);
      const [, tr] = sqToCoords(move[1]);
      if (Math.abs(tr - fr) === 2) ne = move[0][0] + ((fr + tr) / 2);
    }
    const val = minimax(sim, nextTurn, nc, ne, depth - 1, -Infinity, Infinity, !maximizing);

    if (maximizing ? val > bestVal : val < bestVal) {
      bestVal = val;
      bestMv = move;
    }
  }

  return { from: bestMv[0], to: bestMv[1] };
}
