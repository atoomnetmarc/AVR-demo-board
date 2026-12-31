// Draws the demo boards with their LEDs. One unit is one millimeter, from the top left of the board.

const SIZE = 99.06;
const PIXELS = 1352; // The size of the images
const BLUE = "110 150 255";

/** The LEDs of the matrix, from left to right and from top to bottom. */
const MATRIX_LEDS = Array.from({ length: 128 }, (_, led) => ({
  x: 11.43 + 5.08 * (led % 16),
  y: 59.69 + 5.08 * Math.floor(led / 16),
  radius: 1.5,
  color: BLUE,
}));

/** The red, green and blue LED of a player are in one housing. */
const playerLeds = (x) => ["255 40 30", "40 255 70", BLUE].map((color) => ({ x, y: 90.8, radius: 2.5, color }));

export const BOARDS = {
  matrix: {
    image: "images/at90s2323.webp",
    label: "Demo board with a matrix of 16 by 8 blue LEDs",
    leds: MATRIX_LEDS,
    dark: true,
    chip: { x: 49.53, y: 27.94, name: "ATtiny85" },
    buttons: [{ x: 28.8, y: 27.9, label: "SW1: reset", action: "reset" }],
  },
  players: {
    image: "images/at90s1200.webp",
    label: "Demo board with two buttons and two RGB LEDs",
    leds: [...playerLeds(39.37), ...playerLeds(59.69)],
    power: { x: 49.53, y: 19.05, radius: 2.5, color: "60 255 90" },
    chip: { x: 49.53, y: 49.53, name: "AT90S1200" },
    buttons: [
      { x: 29.7, y: 90.9, label: "SW1: player 1", action: 0, key: { name: "A", x: 19.5, y: 90.9 } },
      { x: 69.3, y: 90.9, label: "SW2: player 2", action: 1, key: { name: "L", x: 79.5, y: 90.9 } },
    ],
  },
};

/** Position on the board as a percentage, for CSS. */
export const percent = (millimeters) => `${(millimeters / SIZE) * 100}%`;

/** Returns the LED at a position from 0 to 1 on the board, or -1. */
export function findLed(leds, x, y) {
  return leds.findIndex((led) => Math.max(Math.abs(x * SIZE - led.x), Math.abs(y * SIZE - led.y)) < 2.54);
}

/** Makes the room dark, so that the blue LEDs are easy to see on the blue board. */
function drawDarkness(context, leds) {
  context.fillStyle = "rgb(0 0 0 / 0.55)";
  context.fillRect(0, 0, SIZE, SIZE);
  context.fillStyle = "rgb(8 12 40 / 0.6)";
  for (const { x, y, radius } of leds) {
    context.beginPath();
    context.arc(x, y, radius, 0, 2 * Math.PI);
    context.fill();
  }
}

/** Draws a white LED with a colored edge, as a camera sees a bright LED. */
function drawBrightLed(context, { x, y, radius, color }, level) {
  if (level < 0.01) return;
  const glow = context.createRadialGradient(x, y, 0, x, y, radius * 2.4);
  glow.addColorStop(0, `rgb(255 255 255 / ${level})`);
  glow.addColorStop(0.36, `rgb(235 242 255 / ${level})`);
  glow.addColorStop(0.46, `rgb(${color} / ${0.8 * level})`);
  glow.addColorStop(1, `rgb(${color} / 0)`);
  context.fillStyle = glow;
  context.fillRect(x - radius * 2.4, y - radius * 2.4, radius * 4.8, radius * 4.8);
}

function drawLight(context, { x, y, radius, color }, level) {
  if (level < 0.01) return;
  const glow = context.createRadialGradient(x, y, 0, x, y, radius * 3.5);
  glow.addColorStop(0, `rgb(255 255 255 / ${level})`);
  glow.addColorStop(0.15, `rgb(${color} / ${level})`);
  glow.addColorStop(0.3, `rgb(${color} / ${0.85 * level})`);
  glow.addColorStop(0.36, `rgb(${color} / ${0.45 * level})`);
  glow.addColorStop(1, `rgb(${color} / 0)`);
  context.fillStyle = glow;
  context.fillRect(x - radius * 3.5, y - radius * 3.5, radius * 7, radius * 7);
}

function drawChipName(context, { x, y, name }) {
  context.save();
  context.translate(x, y);
  context.rotate(Math.PI / 2);
  context.fillStyle = "#c4c4c0";
  context.textAlign = "center";
  context.textBaseline = "middle";
  context.font = "bold 1.7px system-ui, sans-serif";
  context.fillText(name, 0, 0);
  context.restore();
}

/**
 * @param {HTMLCanvasElement} canvas
 * @param {HTMLImageElement} image The render of the board
 * @param {object} board From BOARDS
 * @param {ArrayLike<number>} levels Brightness of each LED, from 0 to 1
 */
export function drawBoard(canvas, image, board, levels) {
  if (canvas.width !== PIXELS) Object.assign(canvas, { width: PIXELS, height: PIXELS });
  const context = canvas.getContext("2d");
  context.setTransform(PIXELS / SIZE, 0, 0, PIXELS / SIZE, 0, 0);
  context.drawImage(image, 0, 0, SIZE, SIZE);
  drawChipName(context, board.chip);
  if (board.power) drawLight(context, board.power, 0.6);
  if (board.dark) drawDarkness(context, board.leds);
  const drawLed = board.dark ? drawBrightLed : drawLight;
  board.leds.forEach((led, index) => drawLed(context, led, levels[index] ?? 0));
}
