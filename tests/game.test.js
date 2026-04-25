import test from "node:test";
import assert from "node:assert/strict";

import {
  advanceGame,
  createInitialState,
  getRandomFreeCell,
  queueDirection,
  startGame
} from "../src/game.js";

test("snake moves one cell in the current direction", () => {
  let state = createInitialState(8);
  state = startGame(state);
  state = advanceGame(state, () => 0);

  assert.deepEqual(state.snake[0], { x: 5, y: 4 });
  assert.equal(state.snake.length, 3);
});

test("snake grows and score increases when eating food", () => {
  let state = createInitialState(8);
  state = {
    ...state,
    food: { x: 5, y: 4 }
  };
  state = startGame(state);
  state = advanceGame(state, () => 0);

  assert.equal(state.score, 1);
  assert.equal(state.snake.length, 4);
  assert.notDeepEqual(state.food, { x: 5, y: 4 });
});

test("reverse direction is ignored", () => {
  const state = createInitialState(8);
  const nextState = queueDirection(state, "left");

  assert.equal(nextState.pendingDirection, "right");
});

test("only one turn is queued per tick", () => {
  const state = createInitialState(8);
  const onceQueued = queueDirection(state, "up");
  const twiceQueued = queueDirection(onceQueued, "left");

  assert.equal(twiceQueued.pendingDirection, "up");
});

test("wall collision ends the game", () => {
  let state = createInitialState(4);
  state = {
    ...state,
    snake: [
      { x: 3, y: 1 },
      { x: 2, y: 1 },
      { x: 1, y: 1 }
    ],
    direction: "right",
    pendingDirection: "right"
  };
  state = startGame(state);
  state = advanceGame(state, () => 0);

  assert.equal(state.status, "game-over");
});

test("food placement avoids occupied cells", () => {
  const food = getRandomFreeCell(
    2,
    [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 0, y: 1 }
    ],
    () => 0
  );

  assert.deepEqual(food, { x: 1, y: 1 });
});

test("moving into the previous tail position is allowed when not growing", () => {
  let state = createInitialState(4);
  state = {
    ...state,
    snake: [
      { x: 2, y: 1 },
      { x: 2, y: 2 },
      { x: 1, y: 2 },
      { x: 1, y: 1 }
    ],
    direction: "left",
    pendingDirection: "left",
    food: { x: 0, y: 0 }
  };
  state = startGame(state);
  state = advanceGame(state, () => 0);

  assert.equal(state.status, "running");
  assert.deepEqual(state.snake[0], { x: 1, y: 1 });
});

test("eating the last free cell wins the game", () => {
  let state = createInitialState(2);
  state = {
    ...state,
    snake: [
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 }
    ],
    direction: "down",
    pendingDirection: "down",
    food: { x: 0, y: 1 },
    score: 3
  };
  state = startGame(state);
  state = advanceGame(state, () => 0);

  assert.equal(state.status, "won");
  assert.equal(state.score, 4);
  assert.equal(state.food, null);
  assert.equal(state.snake.length, 4);
});

test("won games no longer advance on later ticks", () => {
  const state = {
    ...createInitialState(2),
    snake: [
      { x: 0, y: 1 },
      { x: 0, y: 0 },
      { x: 1, y: 0 },
      { x: 1, y: 1 }
    ],
    direction: "left",
    pendingDirection: "left",
    food: null,
    score: 4,
    status: "won"
  };

  const nextState = advanceGame(state, () => 0);

  assert.deepEqual(nextState, state);
});
