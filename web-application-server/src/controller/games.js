import { Hono } from "hono";

const games = new Hono();

// INCIPIT Task 3.1
import { createGame, gameLegalMoves, getGame, playEngineMove, playMove } from "../model/games.js";
import { InvalidBodyError } from "../errors.js";
import { serializeError, serializeGame } from "../server-view/serialize.js";
import { serializeMoves } from "../server-view/serialize-moves.js";

const SQUARE = /^[a-h][1-8]$/;
const PROMOTIONS = ["n", "b", "r", "q"];

// Reads the body as JSON. An empty body counts as {}, anything that is not a JSON object is rejected.
async function readBody(c) {
  const text = await c.req.text();
  if (text.trim() === "") return {};
  let body;
  try {
    body = JSON.parse(text);
  } catch {
    throw new InvalidBodyError("The request body is not valid JSON");
  }
  if (body === null || typeof body !== "object" || Array.isArray(body)) {
    throw new InvalidBodyError("The request body must be a JSON object");
  }
  return body;
}

function badRequest(message) {
  return Response.json(serializeError(new Error(message)), { status: 400 });
}

// POST /api/games  { "fen": "…" } (optional)
games.post("/", async (c) => {
  const { fen } = await readBody(c);
  if (fen !== undefined && typeof fen !== "string") return badRequest('"fen" must be a string');

  const game = await createGame(fen);
  return c.json(serializeGame(game), 201, { Location: `/api/games/${game.id}` });
});

// GET /api/games/{id}
games.get("/:id", (c) => c.json(serializeGame(getGame(c.req.param("id")))));

// GET /api/games/{id}/legal-moves?from=g1
games.get("/:id/legal-moves", async (c) => {
  const from = c.req.query("from");
  if (from !== undefined && !SQUARE.test(from)) return badRequest(`Invalid from "${from}": expected a square like "g1"`);

  return c.json(serializeMoves(await gameLegalMoves(c.req.param("id"), from)));
});

// POST /api/games/{id}/moves  { "from": "e7", "to": "e8", "promotion": "q" }
games.post("/:id/moves", async (c) => {
  const id = c.req.param("id");
  getGame(id); // 404 before looking at the body
  const { from, to, promotion = null } = await readBody(c);
  if (!SQUARE.test(from)) return badRequest('"from" must be a square like "e2"');
  if (!SQUARE.test(to)) return badRequest('"to" must be a square like "e4"');
  if (promotion !== null && !PROMOTIONS.includes(promotion)) return badRequest('"promotion" must be one of n, b, r, q');

  return c.json(serializeGame(await playMove(id, { from, to, promotion })));
});

// POST /api/games/{id}/engine-move  { "depth": 3 } (optional)
games.post("/:id/engine-move", async (c) => {
  const id = c.req.param("id");
  getGame(id);
  const { depth } = await readBody(c);
  if (depth !== undefined && !(Number.isInteger(depth) && depth >= 1 && depth <= 6)) {
    return badRequest('"depth" must be a whole number from 1 to 6');
  }

  return c.json(serializeGame(await playEngineMove(id, depth)));
});
// FINIS Task 3.1

export default games;