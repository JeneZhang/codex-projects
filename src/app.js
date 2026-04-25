import {
  GRID_SIZE,
  TICK_MS,
  advanceGame,
  createInitialState,
  createSeededRandom,
  queueDirection,
  restartGame,
  startGame,
  togglePause
} from "./game.js";

const board = document.querySelector("#board");
const scoreValue = document.querySelector("#score");
const stateValue = document.querySelector("#state");
const startButton = document.querySelector("#start-button");
const pauseButton = document.querySelector("#pause-button");
const restartButton = document.querySelector("#restart-button");
const controlButtons = document.querySelectorAll("[data-direction]");

const random = createSeededRandom(Date.now());
let state = createInitialState(GRID_SIZE);

setupBoard();
render(state);

const tick = window.setInterval(() => {
  state = advanceGame(state, random);
  render(state);
}, TICK_MS);

window.addEventListener("keydown", (event) => {
  const direction = getDirectionFromKey(event.key);

  if (direction) {
    event.preventDefault();
    if (state.status === "ready") {
      state = startGame(state);
    }
    state = queueDirection(state, direction);
    render(state);
    return;
  }

  if (event.key === " ") {
    event.preventDefault();
    state = togglePause(state);
    render(state);
  }
});

startButton.addEventListener("click", () => {
  state = startGame(state);
  board.focus();
  render(state);
});

pauseButton.addEventListener("click", () => {
  state = togglePause(state);
  board.focus();
  render(state);
});

restartButton.addEventListener("click", () => {
  state = restartGame(GRID_SIZE);
  board.focus();
  render(state);
});

controlButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const direction = button.dataset.direction;

    if (state.status === "ready") {
      state = startGame(state);
    }

    state = queueDirection(state, direction);
    board.focus();
    render(state);
  });
});

window.addEventListener("beforeunload", () => {
  window.clearInterval(tick);
});

function setupBoard() {
  board.style.gridTemplateColumns = `repeat(${GRID_SIZE}, 1fr)`;
  board.style.gridTemplateRows = `repeat(${GRID_SIZE}, 1fr)`;

  for (let i = 0; i < GRID_SIZE * GRID_SIZE; i += 1) {
    const cell = document.createElement("div");
    cell.className = "cell";
    board.append(cell);
  }
}

function render(nextState) {
  const cells = board.children;
  const snakeSet = new Set(nextState.snake.map((segment) => `${segment.x},${segment.y}`));
  const foodKey = nextState.food ? `${nextState.food.x},${nextState.food.y}` : null;

  for (let y = 0; y < nextState.gridSize; y += 1) {
    for (let x = 0; x < nextState.gridSize; x += 1) {
      const index = y * nextState.gridSize + x;
      const key = `${x},${y}`;
      const cell = cells[index];
      cell.className = "cell";

      if (snakeSet.has(key)) {
        cell.classList.add("snake");
      } else if (foodKey === key) {
        cell.classList.add("food");
      }
    }
  }

  scoreValue.textContent = String(nextState.score);
  stateValue.textContent = getStatusLabel(nextState.status);
  pauseButton.textContent = nextState.status === "paused" ? "Resume" : "Pause";
}

function getDirectionFromKey(key) {
  switch (key) {
    case "ArrowUp":
    case "w":
    case "W":
      return "up";
    case "ArrowDown":
    case "s":
    case "S":
      return "down";
    case "ArrowLeft":
    case "a":
    case "A":
      return "left";
    case "ArrowRight":
    case "d":
    case "D":
      return "right";
    default:
      return null;
  }
}

function getStatusLabel(status) {
  switch (status) {
    case "running":
      return "Running";
    case "paused":
      return "Paused";
    case "game-over":
      return "Game Over";
    case "won":
      return "You Win";
    default:
      return "Ready";
  }
}
