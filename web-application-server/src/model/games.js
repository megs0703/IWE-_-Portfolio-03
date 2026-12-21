// INCIPIT Task 1
import Board from "./board.js";
import { engineMove, legalMoves, validateMove } from "./move-generator.js";
import { GameFinishedError, GameNotFoundError, IllegalMoveError } from "../errors.js";

const START_FEN = "rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1";

// id -> { id, board, status, lastMove }
// Only kept in memory, so restarting the server clears all games.
const games = new Map();

// A new position from a FEN can't tell us its status, so we work it out:
// no legal moves = checkmate or stalemate, and the two draw rules we can
// see from the board alone (50-move rule, only kings and at most one minor piece).
async function statusOf(board) {
  if (board.halfmoveClock >= 100) return "draw";
  const others = board.pieces.map(([, piece]) => piece.name).filter((name) => name !== "king");
  if (others.length === 0 || (others.length === 1 && ["knight", "bishop"].includes(others[0]))) return "draw";
  const moves = await legalMoves(board.toFen());
  return moves.length > 0 ? "ongoing" : "finished";
}

export async function createGame(fen = START_FEN) {
  const board = Board.parse(fen);
  const status = await statusOf(board);
  if (status !== "ongoing") throw new GameFinishedError("The game in this position is already over");

  const game = { id: crypto.randomUUID(), board, status, lastMove: null };
  games.set(game.id, game);
  return game;
}

export function getGame(id) {
  const game = games.get(id);
  if (!game) throw new GameNotFoundError(`No game with the ID "${id}"`);
  return game;
}

export async function gameLegalMoves(id, from) {
  const game = getGame(id);
  if (game.status !== "ongoing") return [];
  return legalMoves(game.board.toFen(), from);
}

function checkOngoing(game) {
  if (game.status !== "ongoing") throw new GameFinishedError(`The game is over (${game.status})`);
}

function update(game, move, result) {
  game.board = result.board;
  game.status = result.status;
  game.lastMove = { ...move, inCheck: result.inCheck };
  return game;
}

export async function playMove(id, move) {
  const game = getGame(id);
  checkOngoing(game);
  const result = await validateMove(game.board.toFen(), move);
  if (!result.legal) throw new IllegalMoveError(`The move ${move.from}-${move.to} is not legal`);
  return update(game, move, result);
}

export async function playEngineMove(id, depth) {
  const game = getGame(id);
  checkOngoing(game);
  const result = await engineMove(game.board.toFen(), depth);
  return update(game, result.move, result);
}
// FINIS Task 1