import { Chess } from "chess.js";

export class InvalidInput extends Error {
  name = "InvalidInput";
}

export class GameOver extends Error {
  name = "GameOver";
}

const VALUES = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 };
const MATE = 1000;

function load(fen) {
  try {
    return new Chess(fen);
  } catch (error) {
    throw new InvalidInput(error.message);
  }
}

function statusOf(chess) {
  if (chess.isCheckmate()) return "checkmate";
  if (chess.isStalemate()) return "stalemate";
  if (chess.isDraw()) return "draw";
  return "ongoing";
}

function positionOf(chess) {
  return { fen: chess.fen(), inCheck: chess.inCheck(), status: statusOf(chess) };
}

function checkSquare(square) {
  if (!/^[a-h][1-8]$/.test(square)) throw new InvalidInput(`"${square}" is not a square`);
}

const moveOf = ({ from, to, promotion }) => ({ from, to, promotion: promotion ?? null });

// Material balance from the view of the side to move, so negamax can negate it per ply.
function material(chess) {
  let score = 0;
  for (const piece of chess.board().flat()) {
    if (piece) score += (piece.color === chess.turn() ? 1 : -1) * VALUES[piece.type];
  }
  return score;
}

// Captures of valuable pieces by cheap ones come first, so that alpha-beta cuts off early.
const gain = (move) =>
  (move.captured ? 10 * VALUES[move.captured] - VALUES[move.piece] : 0) + (move.promotion ? VALUES[move.promotion] : 0);

// The search uses the internal move API of chess.js: the public moves({ verbose: true })
// and move() compute two FEN strings per move, which makes the search about 50 times slower.
function orderedMoves(chess) {
  return chess._moves().sort((a, b) => gain(b) - gain(a));
}

// Negamax with alpha-beta pruning. A score outside (alpha, beta) is only a bound, which is
// enough to tell that a move is no better than one found before.
function negamax(chess, depth, alpha, beta) {
  const moves = orderedMoves(chess);
  // Adding the remaining depth prefers the faster mate.
  if (moves.length === 0) return chess.inCheck() ? -(MATE + depth) : 0;
  if (chess.isInsufficientMaterial() || chess.isDrawByFiftyMoves()) return 0;
  if (depth === 0) return material(chess);
  for (const move of moves) {
    chess._makeMove(move);
    const score = -negamax(chess, depth - 1, -beta, -alpha);
    chess._undoMove();
    if (score > alpha) alpha = score;
    if (alpha >= beta) break;
  }
  return alpha;
}

/**
 * All legal moves in the position, optionally only those of the piece on `from`.
 * legalMoves(startFen, "g1") → [{ from: "g1", to: "f3", promotion: null }, { from: "g1", to: "h3", promotion: null }]
 */
export function legalMoves(fen, from) {
  const chess = load(fen);
  if (from !== undefined) checkSquare(from);
  return chess.moves({ square: from, verbose: true }).map(moveOf);
}

/**
 * Plays a move given by its squares and an optional promotion piece ("n", "b", "r" or "q").
 * Returns the position after the move, or null if the move is illegal.
 * validateMove(startFen, { from: "e2", to: "e4" }) → { fen: "…", inCheck: false, status: "ongoing" }
 */
export function validateMove(fen, { from, to, promotion } = {}) {
  const chess = load(fen);
  checkSquare(from);
  checkSquare(to);
  if (promotion != null && !"nbrq".includes(promotion)) throw new InvalidInput(`"${promotion}" is not a promotion piece`);
  try {
    chess.move({ from, to, promotion: promotion ?? undefined });
  } catch {
    return null;
  }
  return positionOf(chess);
}

/**
 * Picks a move for the side to move by searching `depth` half-moves ahead (1 to 6).
 * Throws GameOver if the side to move has no legal move left.
 * engineMove(fen) → { move: { from: "e7", to: "e5", promotion: null }, position: { fen: "…", inCheck: false, status: "ongoing" } }
 */
export function engineMove(fen, depth = 3) {
  const chess = load(fen);
  if (!Number.isInteger(depth) || depth < 1 || depth > 6) throw new InvalidInput(`depth must be from 1 to 6, not ${depth}`);
  const moves = chess.moves({ verbose: true });
  if (moves.length === 0) throw new GameOver(`the game is over (${statusOf(chess)})`);

  // Scores are whole numbers, so the window above bestScore - 1 still scores every move
  // that ties with the best one exactly. Among those, the engine picks one at random.
  let bestScore = -Infinity;
  let best = [];
  for (const move of moves) {
    chess.move(move);
    const score = -negamax(chess, depth - 1, -Infinity, -(bestScore - 1));
    chess.undo();
    if (score > bestScore) [bestScore, best] = [score, [move]];
    else if (score === bestScore) best.push(move);
  }

  const move = best[Math.floor(Math.random() * best.length)];
  chess.move(move);
  return { move: moveOf(move), position: positionOf(chess) };
}
