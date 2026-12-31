// Tests the built emulator with the firmware: node test.mjs

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import createEmulator from "./dist/emulator.js";
import { Rounds } from "./dist/round.js";

const CYCLES_PER_MS = 8000;
const COLUMNS = 16;
const ROWS = 8;
const LEDS = COLUMNS * ROWS;

async function start(name, init) {
  const emulator = await createEmulator();
  assert.equal(emulator[init](), 0);
  emulator.HEAPU8.set(readFileSync(new URL(`dist/${name}.bin`, import.meta.url)), emulator._demo_flash());
  return emulator;
}

function run(emulator, ms) {
  for (let i = 0; i < ms; i++) assert.equal(emulator._demo_run(CYCLES_PER_MS), 1, "the AVR stopped");
}

const read = (emulator, pointer, length) => [...emulator.HEAPF32.slice(pointer / 4, pointer / 4 + length)];

/** The next picture on the LEDs as a string of 0 and 1. It is stable when two measurements are the same. */
function picture(emulator) {
  for (let previous; ; ) {
    emulator._demo_matrix_levels();
    run(emulator, 10); // All 8 rows
    const levels = read(emulator, emulator._demo_matrix_levels(), LEDS);
    const current = levels.join("");
    if (current === previous) return current;
    previous = current;
  }
}

function nextGeneration(cells) {
  const cell = (x, y) => Number(cells[((y + ROWS) % ROWS) * COLUMNS + ((x + COLUMNS) % COLUMNS)]);
  return Array.from({ length: LEDS }, (_, led) => {
    const x = led % COLUMNS;
    const y = Math.floor(led / COLUMNS);
    let neighbours = -cell(x, y);
    for (const dx of [-1, 0, 1]) for (const dy of [-1, 0, 1]) neighbours += cell(x + dx, y + dy);
    return neighbours === 3 || (neighbours === 2 && cell(x, y)) ? 1 : 0;
  }).join("");
}

const EMPTY = "0".repeat(LEDS);

async function testGameOfLife() {
  const emulator = await start("game-of-life", "_demo_init_matrix");
  run(emulator, 20);
  let previous = picture(emulator);
  let generations = 0;
  let restarts = 0;
  for (let i = 0; i < 3000; i++) {
    const current = picture(emulator);
    if (current === previous) continue;
    if (previous === EMPTY) restarts++;
    else if (current !== EMPTY) {
      assert.equal(current, nextGeneration(previous), `generation ${generations}`);
      generations++;
    }
    previous = current;
  }
  assert.ok(generations > 100 && restarts > 0, `${generations} generations, ${restarts} restarts`);
  console.log(`Game of Life: ${generations} generations follow the rules, ${restarts} restarts`);
}

async function testDrawing() {
  const emulator = await start("game-of-life", "_demo_init_matrix");
  run(emulator, 500);
  const glider = [[1, 0], [2, 1], [0, 2], [1, 2], [2, 2]];
  const columns = new Uint8Array(COLUMNS);
  for (const [x, y] of glider) columns[x] |= 1 << y;
  emulator.HEAPU8.set(columns, emulator._demo_draw());
  run(emulator, 10);
  let expected = Array.from({ length: LEDS }, (_, led) => (columns[led % COLUMNS] >> Math.floor(led / COLUMNS)) & 1).join("");
  let current = picture(emulator);
  assert.equal(current, expected, "the drawing is on the LEDs");
  for (let generation = 0; generation < 30; generation++) {
    expected = nextGeneration(expected);
    for (let i = 0; i < 100 && current !== expected; i++) current = picture(emulator);
    assert.equal(current, expected, `glider generation ${generation}`);
  }
  console.log("Drawing: a glider lives for 30 generations");
}

async function testScroller() {
  const emulator = await start("matrix-text-scroller", "_demo_init_matrix");
  // Columns that enter on the right: "1998"
  const text = [];
  let previous = "";
  for (let i = 0; i < 1000 && text.length < 24; i++) {
    const current = picture(emulator);
    if (current !== previous && current !== EMPTY) {
      text.push(Array.from({ length: ROWS }, (_, y) => current[y * COLUMNS + COLUMNS - 1]));
    }
    previous = current;
  }
  const rows = Array.from({ length: ROWS }, (_, y) => text.map((column) => (column[y] === "1" ? "#" : ".")).join(""));
  console.log(`Text scroller:\n${rows.join("\n")}`);
}

/** Plays one round. Each player presses after a time in milliseconds from the moment that blue goes off. */
async function play(...delays) {
  const emulator = await start("reaction-time-game", "_demo_init_players");
  const levels = () => {
    emulator._demo_player_levels();
    run(emulator, 1);
    return read(emulator, emulator._demo_player_levels(), 6).map(Math.round).join("");
  };
  run(emulator, 10);
  assert.equal(levels(), "001001", "both LEDs are blue");
  let ms = 0;
  if (delays.some((delay) => delay >= 0)) while (levels() === "001001") assert.ok(++ms < 6000);
  for (let i = 0; i <= 300; i++) {
    delays.map(Math.abs).forEach((at, player) => {
      if (at === i) emulator._demo_press(player, 1);
      if (at + 100 === i) emulator._demo_press(player, 0);
    });
    run(emulator, 1);
  }
  return levels();
}

async function testRounds() {
  const emulator = await start("reaction-time-game", "_demo_init_players");
  const messages = [];
  const rounds = new Rounds((round) => messages.push(round));
  const presses = new Map(); // Moment: player
  let round = 0;
  for (let ms = 1; ms < 60000 && round < 4; ms++) {
    run(emulator, 1);
    const count = messages.length;
    const before = emulator._demo_player_leds();
    rounds.update(ms, before);
    if (messages.length > count && messages.at(-1).type === "start") {
      round++;
      if (round === 2) presses.set(ms + 300, 0); // Too early
    }
    if (round === 1 && before === 0 && !presses.size) presses.set(ms + 200, 1).set(ms + 260, 0);
    if (presses.has(ms)) {
      emulator._demo_press(presses.get(ms), 1);
      rounds.press(ms, presses.get(ms));
    }
    if (presses.has(ms - 50)) emulator._demo_press(presses.get(ms - 50), 0);
  }
  assert.deepEqual(messages, [
    { type: "start" },
    { type: "time", player: 1, ms: 200 },
    { type: "result", winners: [false, true], early: false },
    { type: "time", player: 0, ms: 260 },
    { type: "start" },
    { type: "result", winners: [false, true], early: true },
    { type: "start" },
    { type: "result", winners: [false, false], early: false },
    { type: "start" },
  ]);
  console.log("Rounds: the times and the results are correct");
}

async function testReactionTimeGame() {
  const [none, red, green] = ["000", "100", "010"];
  assert.equal(await play(50, 90), green + red, "player 1 is faster");
  assert.equal(await play(90, 50), red + green, "player 2 is faster");
  assert.equal(await play(50, 50), green + green, "both at once");
  assert.equal(await play(-50, -9999), red + green, "player 1 is too early");
  assert.equal(await play(9999, 9999), none + none, "nobody pressed yet");
  console.log("Reaction Time Game: 5 rounds have the correct result");
}

await Promise.all([testGameOfLife(), testDrawing(), testScroller(), testReactionTimeGame(), testRounds()]);
