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
  const foodKey = nextState.food ? `${nextState.food.x},${nextState.food.y}` : null;
  const foodType = nextState.food?.type ?? "normal";
  const segmentMeta = new Map();

  nextState.snake.forEach((segment, index) => {
    const key = `${segment.x},${segment.y}`;
    const previous = nextState.snake[index - 1] ?? null;
    const next = nextState.snake[index + 1] ?? null;
    segmentMeta.set(key, {
      index,
      previous,
      next
    });
  });

  for (let y = 0; y < nextState.gridSize; y += 1) {
    for (let x = 0; x < nextState.gridSize; x += 1) {
      const index = y * nextState.gridSize + x;
      const key = `${x},${y}`;
      const cell = cells[index];
      cell.className = "cell";

      if (segmentMeta.has(key)) {
        const meta = segmentMeta.get(key);
        cell.classList.add("snake");

        if (meta.index === 0) {
          cell.classList.add("snake-head", `dir-${nextState.direction}`);
        } else if (meta.index === nextState.snake.length - 1) {
          cell.classList.add("snake-tail", `dir-${getTailDirection(meta.previous, { x, y })}`);
        } else {
          cell.classList.add(...getBodyClasses(meta.index, meta.previous, { x, y }, meta.next));
        }
      } else if (foodKey === key) {
        cell.classList.add("food");
        cell.classList.add(`food-${foodType}`);
      }
    }
  }

  scoreValue.textContent = String(nextState.score);
  stateValue.textContent = getStatusLabel(nextState.status);
  pauseButton.textContent = nextState.status === "paused" ? "Resume" : "Pause";
}

function getBodyClasses(index, previous, current, next) {
  const classes = ["snake-body", index % 2 === 0 ? "snake-body-even" : "snake-body-odd"];

  if (!previous || !next) {
    classes.push("snake-body-straight", "axis-horizontal");
    return classes;
  }

  const previousDirection = getDeltaDirection(previous.x - current.x, previous.y - current.y);
  const nextDirection = getDeltaDirection(current.x - next.x, current.y - next.y);

  if (previousDirection === nextDirection) {
    classes.push(
      "snake-body-straight",
      previousDirection === "left" || previousDirection === "right" ? "axis-horizontal" : "axis-vertical"
    );
    return classes;
  }

  classes.push("snake-body-turn", getTurnClass(previousDirection, nextDirection));
  return classes;
}

function getTailDirection(previous, current) {
  if (!previous) {
    return "up";
  }

  return getDeltaDirection(current.x - previous.x, current.y - previous.y);
}

function getTurnClass(previousDirection, nextDirection) {
  const directions = new Set([previousDirection, nextDirection]);

  if (directions.has("up") && directions.has("right")) {
    return "turn-up-right";
  }

  if (directions.has("up") && directions.has("left")) {
    return "turn-up-left";
  }

  if (directions.has("down") && directions.has("right")) {
    return "turn-down-right";
  }

  return "turn-down-left";
}

function getDeltaDirection(deltaX, deltaY) {
  if (deltaX > 0) {
    return "right";
  }

  if (deltaX < 0) {
    return "left";
  }

  if (deltaY > 0) {
    return "down";
  }

  return "up";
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
    default:
      return "Ready";
  }
}
