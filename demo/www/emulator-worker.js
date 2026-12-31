// Runs the AVR in simavr, so that the page stays responsive.
//
// Receives { firmware, board } once, { running: boolean }, { button, pressed } and { cells: Uint8Array }.
// Posts { levels: Float32Array, cells: Uint8Array } for each update, { megahertz } each second,
// { round } from round.js, { stopped: true } and { error: string }.

import createEmulator from "./emulator.js";
import { Rounds } from "./round.js";

const CYCLES_PER_MS = 8000;
const STEP_MS = 16; // Real time between two updates of the page
const MAX_LAG_MS = 250; // The program runs slower when the computer is later than this
const COLUMNS = 16;

let emulator;
let board;
let running = false;
let timer;
let time; // Wall clock of the simulated time
let simulatedMs = 0;
let rounds; // Only for the board with players
const measured = { start: 0, ms: 0 };

function postSpeed(now) {
  const elapsed = now - measured.start;
  if (elapsed < 1000) return;
  postMessage({ megahertz: (measured.ms * CYCLES_PER_MS) / elapsed / 1000 });
  Object.assign(measured, { start: now, ms: 0 });
}

function postLeds() {
  const isMatrix = board.name === "matrix";
  const levels = (isMatrix ? emulator._demo_matrix_levels() : emulator._demo_player_levels()) / 4;
  const message = { levels: emulator.HEAPF32.slice(levels, levels + board.leds) };
  if (isMatrix) message.cells = emulator.HEAPU8.slice(emulator._demo_cells(), emulator._demo_cells() + COLUMNS);
  postMessage(message);
}

/** Runs the AVR until the simulated time is the real time. Returns false when the AVR stops. */
function catchUp() {
  const now = performance.now();
  time = Math.max(time, now - MAX_LAG_MS);
  let isRunning = true;
  let ms = 0;
  while (isRunning && time < now && performance.now() - now < STEP_MS) {
    isRunning = emulator._demo_run(CYCLES_PER_MS);
    time++;
    ms++;
    simulatedMs++;
    rounds?.update(simulatedMs, emulator._demo_player_leds());
  }
  measured.ms += ms;
  if (ms) postLeds();
  return isRunning;
}

function step() {
  const isRunning = catchUp();
  const now = performance.now();
  if (!isRunning) {
    postMessage({ stopped: true });
    return;
  }
  postSpeed(now);
  timer = setTimeout(step, time < now ? 0 : STEP_MS);
}

function press(button, pressed) {
  if (!emulator) return;
  if (running) catchUp(); // The press is at the correct moment, not at the next step
  emulator._demo_press(button, pressed);
  if (pressed) rounds?.press(simulatedMs, button);
}

function setRunning(value) {
  running = value;
  clearTimeout(timer);
  if (!running || !emulator) return;
  time = measured.start = performance.now();
  measured.ms = 0;
  step();
}

async function start(firmware) {
  const instance = await createEmulator();
  if ((board.name === "matrix" ? instance._demo_init_matrix() : instance._demo_init_players()) !== 0) {
    throw new Error("cannot start the emulator");
  }
  instance.HEAPU8.set(new Uint8Array(firmware), instance._demo_flash());
  emulator = instance;
  if (board.name === "players") rounds = new Rounds((round) => postMessage({ round }));
  setRunning(running);
}

onmessage = ({ data }) => {
  if (data.firmware) {
    board = data.board;
    start(data.firmware).catch((error) => postMessage({ error: String(error?.message ?? error) }));
  } else if ("running" in data) setRunning(data.running);
  else if ("button" in data) press(data.button, data.pressed);
  else if (data.cells) emulator?.HEAPU8.set(data.cells, emulator._demo_draw());
};
