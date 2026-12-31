// Demo page: shows a demo board and connects it to the emulated AVR.

import { BOARDS, drawBoard, findLed, percent } from "./boards.js";
import { PROGRAMS } from "./programs.js";

const COLUMNS = 16;

const element = (id) => document.getElementById(id);
const canvas = element("canvas");
const programElement = element("program");
const pauseElement = element("pause");
const statusElement = element("status");

const image = new Image();
let program;
let board;
let worker;
let paused;
let ready; // The first cells are here
let cells = new Uint8Array(COLUMNS); // The Game of Life: a byte for each column, a bit for each row
let edited; // The visitor changed the cells
let players; // The score of the Reaction Time Game
let pen; // While the visitor draws: true makes cells, false removes them

function showStatus(text, isError = false) {
  statusElement.textContent = text;
  statusElement.className = isError ? "error" : "";
}

const showError = (error) => showStatus(`The demo stopped: ${error.message ?? error}`, true);

const updateRunning = () => worker?.postMessage({ running: !paused && !document.hidden });

const hasCell = (led) => (cells[led % COLUMNS] >> Math.floor(led / COLUMNS)) & 1;

const drawCells = () => drawBoard(canvas, image, board, board.leds.map((_, led) => hasCell(led)));

function setPaused(value) {
  paused = value;
  pauseElement.textContent = paused ? "Play" : "Pause";
  if (paused) {
    showStatus("Paused. Draw on the LEDs, then press Play.");
    drawCells();
  } else {
    showStatus("Running");
    if (edited) worker?.postMessage({ cells });
    edited = false;
  }
  updateRunning();
}

function setCell(led, value) {
  const row = 1 << Math.floor(led / COLUMNS);
  if (value) cells[led % COLUMNS] |= row;
  else cells[led % COLUMNS] &= ~row;
  edited = true;
  drawCells();
}

function ledAt(event) {
  const { left, top, width, height } = canvas.getBoundingClientRect();
  return findLed(board.leds, (event.clientX - left) / width, (event.clientY - top) / height);
}

canvas.onpointerdown = (event) => {
  const led = program.drawable && ready ? ledAt(event) : -1;
  if (led < 0) return;
  if (!paused) setPaused(true);
  canvas.setPointerCapture(event.pointerId);
  pen = !hasCell(led);
  setCell(led, pen);
};
canvas.onpointermove = (event) => {
  const led = pen === undefined ? -1 : ledAt(event);
  if (led >= 0) setCell(led, pen);
};
canvas.onpointerup = canvas.onpointercancel = () => (pen = undefined);

function press(button, pressed) {
  worker?.postMessage({ button: button.action, pressed });
  for (const { classList } of button.elements) classList.toggle("pressed", pressed);
}

function createButton(button, { x, y, name = "" }) {
  const result = document.createElement("button");
  Object.assign(result, { type: "button", title: button.label, ariaLabel: button.label, textContent: name });
  Object.assign(result.style, { left: percent(x), top: percent(y) });
  if (button.action === "reset") result.onclick = restart;
  else {
    result.onpointerdown = (event) => {
      result.setPointerCapture(event.pointerId);
      press(button, true);
    };
    result.onpointerup = result.onpointercancel = () => press(button, false);
  }
  return result;
}

/** Puts a real button on each push button of the board, and its key next to it. */
function showButtons() {
  for (const old of element("board").querySelectorAll("button")) old.remove();
  for (const button of board.buttons) {
    button.elements = [createButton(button, button)];
    if (button.key) {
      const key = createButton(button, button.key);
      key.className = "key";
      button.elements.push(key);
    }
    element("board").append(...button.elements);
  }
}

function showScore() {
  const show = (row, text) => players.forEach((player, index) => (element(row).cells[index + 1].textContent = text(player)));
  show("round", ({ round }) => round);
  show("best", ({ best }) => (best === undefined ? "-" : `${best} ms`));
  show("wins", ({ wins }) => wins);
}

function updateScore({ type, player, ms, winners, early }) {
  if (type === "start") for (const each of players) each.round = "";
  else if (type === "time") {
    players[player].round = `${ms} ms`;
    players[player].best = Math.min(ms, players[player].best ?? Infinity);
  } else {
    players.forEach((each, index) => {
      if (winners[index]) each.wins++;
      else if (early) each.round = "too early";
    });
    if (!winners.includes(true) && !early) for (const each of players) each.round = "too late";
  }
  showScore();
}

function pressKey(event) {
  const button = board?.buttons.find(({ key }) => key?.name === event.key.toUpperCase());
  if (button && !event.repeat && !event.ctrlKey && !event.metaKey) press(button, event.type === "keydown");
}

function showMessage({ levels, cells: newCells, megahertz, round, stopped, error }) {
  if (error) showError(error);
  else if (paused) return; // From before the pause
  else if (levels) {
    if (newCells) cells = newCells;
    ready = true;
    drawBoard(canvas, image, board, levels);
  } else if (round) updateScore(round);
  else if (megahertz) showStatus(`Running at ${megahertz.toFixed(1)} of 8 MHz`);
  else if (stopped) showStatus("The program stopped. Press Reset to start it again.");
}

/** Shows the board of the chosen program and switches it on. */
async function start() {
  const name = programElement.value;
  worker?.terminate();
  worker = undefined;
  program = PROGRAMS[name];
  board = BOARDS[program.board];
  paused = ready = edited = false;
  pen = undefined;
  pauseElement.textContent = "Pause";
  pauseElement.hidden = element("clear").hidden = !program.drawable;
  canvas.classList.toggle("drawable", Boolean(program.drawable));
  canvas.style.touchAction = program.drawable ? "none" : "";
  canvas.ariaLabel = board.label;
  element("text").textContent = program.text;
  element("chip").textContent = program.chip;
  element("score").hidden = program.board !== "players";
  players = [0, 1].map(() => ({ round: "", best: undefined, wins: 0 }));
  showScore();
  showButtons();
  showStatus("Starting...");

  if (!image.src.endsWith(board.image)) image.src = board.image;
  const [response] = await Promise.all([fetch(`${name}.bin`), image.decode()]);
  if (!response.ok) throw new Error(`cannot load ${name}.bin (HTTP ${response.status})`);
  const firmware = await response.arrayBuffer();
  if (name !== programElement.value || worker) return; // The visitor chose another program
  drawBoard(canvas, image, board, []);
  worker = new Worker("emulator-worker.js", { type: "module" });
  worker.onmessage = ({ data }) => showMessage(data);
  worker.onerror = (event) => showError(event.message);
  worker.postMessage({ firmware, board: { name: program.board, leds: board.leds.length } }, [firmware]);
  updateRunning();
}

const restart = () => start().catch(showError);

programElement.append(...Object.entries(PROGRAMS).map(([name, { title }]) => new Option(title, name)));
programElement.onchange = restart;
element("reset").onclick = restart;
pauseElement.onclick = () => ready && setPaused(!paused);
element("clear").onclick = () => {
  if (!ready) return;
  cells = new Uint8Array(COLUMNS);
  edited = true;
  setPaused(true);
};
onkeydown = onkeyup = pressKey;
document.onvisibilitychange = updateRunning;
restart();
