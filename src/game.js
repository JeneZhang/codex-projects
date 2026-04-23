export const GRID_SIZE = 16;
export const INITIAL_DIRECTION = "right";
export const TICK_MS = 140;
export const FOOD_TYPES = {
  normal: {
    type: "normal",
    score: 1
  },
  bonus: {
    type: "bonus",
    score: 3
  }
};

const DIRECTION_VECTORS = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 }
};

const OPPOSITES = {
  up: "down",
  down: "up",
  left: "right",
  right: "left"
};

export function createInitialState(gridSize = GRID_SIZE) {
  const middle = Math.floor(gridSize / 2);
  const snake = [
    { x: middle, y: middle },
    { x: middle - 1, y: middle },
    { x: middle - 2, y: middle }
  ];

  return {
    gridSize,
    snake,
    direction: INITIAL_DIRECTION,
    pendingDirection: INITIAL_DIRECTION,
    food: spawnFood(gridSize, snake, createSeededRandom(1)),
    score: 0,
    status: "ready"
  };
}

export function createSeededRandom(seed = 1) {
  let value = seed >>> 0;

  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

export function queueDirection(state, nextDirection) {
  if (!DIRECTION_VECTORS[nextDirection]) {
    return state;
  }

  if (state.pendingDirection !== state.direction) {
    return state;
  }

  const blocked = OPPOSITES[state.direction] === nextDirection && state.snake.length > 1;
  if (blocked) {
    return state;
  }

  return {
    ...state,
    pendingDirection: nextDirection
  };
}

export function advanceGame(state, random = Math.random) {
  if (state.status !== "running") {
    return state;
  }

  const direction = state.pendingDirection;
  const vector = DIRECTION_VECTORS[direction];
  const nextHead = {
    x: state.snake[0].x + vector.x,
    y: state.snake[0].y + vector.y
  };

  const ateFood = state.food ? sameCell(nextHead, state.food) : false;
  const collisionBody = ateFood ? state.snake : state.snake.slice(0, -1);

  if (isOutOfBounds(nextHead, state.gridSize) || hitsSnake(nextHead, collisionBody)) {
    return {
      ...state,
      direction,
      status: "game-over"
    };
  }

  const nextSnake = [nextHead, ...state.snake];

  if (!ateFood) {
    nextSnake.pop();
  }

  const nextFood = ateFood ? spawnFood(state.gridSize, nextSnake, random) : state.food;
  const scoreDelta = ateFood ? getFoodScore(state.food) : 0;

  return {
    ...state,
    snake: nextSnake,
    direction,
    pendingDirection: direction,
    food: nextFood,
    score: state.score + scoreDelta
  };
}

export function startGame(state) {
  if (state.status === "running" || state.status === "game-over") {
    return state;
  }

  return {
    ...state,
    status: "running"
  };
}

export function togglePause(state) {
  if (state.status === "running") {
    return {
      ...state,
      status: "paused"
    };
  }

  if (state.status === "paused" || state.status === "ready") {
    return {
      ...state,
      status: "running"
    };
  }

  return state;
}

export function restartGame(gridSize = GRID_SIZE) {
  return createInitialState(gridSize);
}

export function getRandomFreeCell(gridSize, snake, random = Math.random) {
  const freeCells = [];

  for (let y = 0; y < gridSize; y += 1) {
    for (let x = 0; x < gridSize; x += 1) {
      const occupied = snake.some((segment) => segment.x === x && segment.y === y);
      if (!occupied) {
        freeCells.push({ x, y });
      }
    }
  }

  if (freeCells.length === 0) {
    return null;
  }

  const index = Math.floor(random() * freeCells.length);
  return freeCells[index];
}

export function spawnFood(gridSize, snake, random = Math.random) {
  const cell = getRandomFreeCell(gridSize, snake, random);

  if (!cell) {
    return null;
  }

  return {
    ...cell,
    type: random() < 0.2 ? FOOD_TYPES.bonus.type : FOOD_TYPES.normal.type
  };
}

export function getFoodScore(food) {
  if (!food) {
    return 0;
  }

  return FOOD_TYPES[food.type]?.score ?? FOOD_TYPES.normal.score;
}

function hitsSnake(cell, snake) {
  return snake.some((segment) => sameCell(segment, cell));
}

function isOutOfBounds(cell, gridSize) {
  return cell.x < 0 || cell.y < 0 || cell.x >= gridSize || cell.y >= gridSize;
}

function sameCell(a, b) {
  return a.x === b.x && a.y === b.y;
}
