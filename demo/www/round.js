// Follows the rounds of the Reaction Time Game from the LEDs and the buttons.

// One bit for each LED, see player_led_on in src/demo.c
const GREEN = [1 << 1, 1 << 4];
const BLUE = (1 << 2) | (1 << 5);

/**
 * Calls `post` with { type: "start" }, { type: "time", player, ms } and
 * { type: "result", winners: boolean[], early: boolean }. All times are in milliseconds of the simulated time.
 */
export class Rounds {
  #leds = 0;
  #go; // The moment that blue went off
  #pressed = [false, false];
  #post;

  constructor(post) {
    this.#post = post;
  }

  update(ms, leds) {
    if (leds === this.#leds) return;
    const wasBlue = this.#leds === BLUE;
    const wasDark = this.#leds === 0;
    this.#leds = leds;
    if (leds === BLUE) {
      this.#go = undefined;
      this.#pressed = [false, false];
      this.#post({ type: "start" });
    } else if (leds === 0) this.#go = wasBlue ? ms : undefined;
    else if (wasBlue || wasDark) {
      this.#post({ type: "result", winners: GREEN.map((green) => Boolean(leds & green)), early: wasBlue });
    }
  }

  press(ms, player) {
    if (this.#go === undefined || this.#pressed[player]) return;
    this.#pressed[player] = true;
    this.#post({ type: "time", player, ms: ms - this.#go });
  }
}
