import { Hono } from "hono";
import api from "./controller/api.js";
import games from "./controller/games.js";
import { FenError, GameFinishedError, GameNotFoundError, IllegalMoveError, InvalidBodyError } from "./errors.js";
import {
  GameOverError,
  InvalidMoveInputError,
  MoveGeneratorUnavailableError,
} from "./model/move-generator.js";
import { serializeError, serializeFenError } from "./server-view/serialize.js";

export const app = new Hono();

app.route("/api/games", games);
app.route("/api", api);

app.onError((error, c) => {
  if (error instanceof FenError) return Response.json(serializeFenError(error), { status: 400 });
  if (error instanceof InvalidBodyError) return Response.json(serializeError(error), { status: 400 });
  if (error instanceof InvalidMoveInputError) return Response.json(serializeError(error), { status: 400 });
  if (error instanceof GameNotFoundError) return Response.json(serializeError(error), { status: 404 });
  if (error instanceof IllegalMoveError) return Response.json(serializeError(error), { status: 422 });
  if (error instanceof GameFinishedError) return Response.json(serializeError(error), { status: 409 });
  if (error instanceof GameOverError) return Response.json(serializeError(error), { status: 409 });
  if (error instanceof MoveGeneratorUnavailableError) return Response.json(serializeError(error), { status: 503 });
  console.error(error);
  return Response.json(serializeError(error), { status: 500 });
});