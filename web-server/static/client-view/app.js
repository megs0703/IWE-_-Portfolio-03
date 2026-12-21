// INCIPIT Task 4.1
// Builds the page with the DOM API and renders the board from the game state.

const FILES = ["a", "b", "c", "d", "e", "f", "g", "h"];

let game = null;     // the game as returned by the server
let selected = null; // square of the selected white piece
let targets = [];    // squares the selected piece can move to
let busy = false;    // true while a request is running

const form = document.createElement("form");
const fenInput = document.createElement("input");
fenInput.name = "fen";
fenInput.placeholder = "Start position (FEN)";
const newGameButton = document.createElement("button");
newGameButton.textContent = "New game";
form.append(fenInput, newGameButton);

const statusLine = document.createElement("p");
statusLine.id = "status";

const boardElement = document.createElement("div");
boardElement.id = "board";

const errorElement = document.createElement("p");
errorElement.id = "error";

const moveList = document.createElement("ol");
moveList.id = "moves";

function pieceAt(square) {
  return game.pieces.find((piece) => piece.square === square) ?? null;
}

function render() {
  renderBoard();
  renderStatus();
}

// White at the bottom: rank 8 first rank 1 last
function renderBoard() {
  const squares = [];
  for (let rank = 8; rank >= 1; rank--) {
    for (let file = 0; file < 8; file++) {
      const square = FILES[file] + rank;
      const element = document.createElement("div");
      element.classList.add("square", (file + rank) % 2 === 0 ? "light" : "dark");
      element.dataset.square = square;

      if (game) {
        if (square === selected) element.classList.add("selected");
        if (targets.includes(square)) element.classList.add("target");
        if (game.lastMove && (square === game.lastMove.from || square === game.lastMove.to)) {
          element.classList.add("last-move");
        }
        const piece = pieceAt(square);
        if (piece) {
          const image = document.createElement("img");
          image.src = `/static/pieces/${piece.color[0]}${piece.letter.toUpperCase()}.svg`;
          image.alt = `${piece.color} ${piece.name}`;
          element.append(image);
        }
      }

      element.addEventListener("click", () => onSquareClick(square));
      squares.push(element);
    }
  }
  boardElement.replaceChildren(...squares);
}

function renderStatus() {
  if (busy) {
    statusLine.textContent = "Waiting for the server…";
  } else if (!game) {
    statusLine.textContent = "Start a new game.";
  } else if (game.status === "checkmate") {
    statusLine.textContent = `Checkmate. ${game.sideToMove === "white" ? "Black" : "White"} wins.`;
  } else if (game.status === "stalemate" || game.status === "draw") {
    statusLine.textContent = `Draw (${game.status}).`;
  } else {
    const check = game.lastMove?.inCheck ? " Check!" : "";
    statusLine.textContent = `${game.sideToMove === "white" ? "Your move (White)." : "Black is thinking…"}${check}`;
  }
}
// FINIS Task 4.1

// INCIPIT Task 4.2
// Sends every request with fetch tells an unreachable server apart from an
// error status and shows when a request is running

class ServerError extends Error {}

async function request(method, path, body) {
  let response;
  try {
    response = await fetch(path, {
      method,
      headers: body ? { "Content-Type": "application/json" } : {},
      body: body ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new ServerError("The server is not reachable. Is it running?");
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new ServerError(`Error ${response.status}: ${data.error ?? response.statusText}`);
  return data;
}

// One request at a time: further clicks are ignored until the answer arrives
// but the page itself never freezes because fetch is asyynchronous
async function run(work) {
  if (busy) return;
  busy = true;
  document.body.classList.add("busy");
  render();
  try {
    showError("");
    await work();
  } catch (error) {
    showError(error.message);
  } finally {
    busy = false;
    document.body.classList.remove("busy");
    render();
  }
}

function showError(message) {
  errorElement.textContent = message;
}
// FINIS Task 4.2

// INCIPIT Task 4.3
// Plays a full game as white against the engine

const isOver = () => game && game.status !== "ongoing";

async function engineMoveIfBlack() {
  if (game && !isOver() && game.sideToMove === "black") {
    game = await request("POST", `/api/games/${game.id}/engine-move`);
    addMove(game.lastMove);
  }
}

form.addEventListener("submit", (event) => {
  event.preventDefault();
  const fen = new FormData(form).get("fen").trim();
  run(async () => {
    game = await request("POST", "/api/games", fen ? { fen } : {});
    selected = null;
    targets = [];
    moveList.replaceChildren();
    await engineMoveIfBlack();
  });
});

function onSquareClick(square) {
  if (busy || !game || isOver() || game.sideToMove !== "white") return;

  if (targets.includes(square)) {
    const from = selected;
    const piece = pieceAt(from);
    const promotion = piece.name === "pawn" && square[1] === "8" ? "q" : null;
    selected = null;
    targets = [];
    run(async () => {
      game = await request("POST", `/api/games/${game.id}/moves`, { from, to: square, promotion });
      addMove(game.lastMove);
      render();
      await engineMoveIfBlack();
    });
    return;
  }

  const piece = pieceAt(square);
  if (piece && piece.color === "white") {
    selected = square;
    targets = [];
    run(async () => {
      const moves = await request("GET", `/api/games/${game.id}/legal-moves?from=${square}`);
      targets = moves.map((move) => move.to);
    });
  } else {
    selected = null;
    targets = [];
    render();
  }
}

function addMove({ from, to, promotion }) {
  const item = document.createElement("li");
  item.textContent = `${from}–${to}${promotion ? `=${promotion.toUpperCase()}` : ""}`;
  moveList.append(item);
}

// The script may run before <body> exists so mount the page once the document is ready
function mount() {
  document.body.append(form, statusLine, boardElement, errorElement, moveList);
  render();
}

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
else mount();
// FINIS Task 4.3