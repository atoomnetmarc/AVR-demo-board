// The programs of the demo. `board` is a key of BOARDS in boards.js.

const MATRIX_CHIP = "The real board has an AT90S2323. This demo simulates an ATtiny85, which fits in the same socket and runs the same source code. Three I/O pins and three shift registers drive the 128 LEDs.";

export const PROGRAMS = {
  "game-of-life": {
    title: "Game of Life",
    board: "matrix",
    drawable: true,
    text: "Conway's Game of Life. Click or drag on the LEDs to draw your own cells, then press Play. The edges are connected: what leaves on the right comes back on the left. The firmware starts again with random cells when nothing new happens.",
    chip: MATRIX_CHIP,
  },
  "matrix-text-scroller": {
    title: "Text scroller",
    board: "matrix",
    text: "The chip tells about itself.",
    chip: MATRIX_CHIP,
  },
  "reaction-time-game": {
    title: "Reaction Time Game",
    board: "players",
    text: "A game for two players. Press your key when the blue LED goes off: A for player 1, L for player 2. The fastest player gets green. Too early is red. Alone? Try to beat your best time.",
    chip: "An AT90S1200, a chip without RAM. The game is written in assembly.",
  },
};
