/**
 * @file demo.c
 * @brief The two demo boards for the browser: the firmware in simavr, with the shift registers, the
 * LEDs and the buttons around it.
 *
 * The page writes the firmware to demo_flash() after demo_init(). Then it calls demo_run() for each
 * part of the simulated time.
 *
 * GAME_LOOP, MATRIX and MATRIX_NEW are the addresses of symbols in the Game of Life firmware.
 *
 * @copyright Marc Ketel
 * SPDX-License-Identifier: Apache-2.0
 */

#include "avr_ioport.h"
#include "sim_avr.h"
#include <emscripten.h>
#include <string.h>

#define FREQUENCY 8000000
/* Cycles that simavr runs at most between two checks of its state. It stops earlier for a timer. */
#define RUN_CYCLES 1000

/* The matrix board. The three shift registers form a chain: rows, columns 0 to 7, columns 8 to 15. */
enum { OE_PIN, DATA_PIN, SCK_PIN };
#define ROWS    8
#define COLUMNS 16

/* The AT90S1200 board: the red, green and blue LED of player 1 and of player 2, and two buttons. */
#define FIRST_LED_PIN    2
#define PLAYER_LEDS      6
#define FIRST_BUTTON_PIN 2
#define BUTTONS          2

static avr_t *avr;
static avr_cycle_count_t run_until;
static avr_cycle_count_t since; /* The LEDs are counted up to this cycle */

static int data, clock, off;
static uint32_t shifted, latched;
static uint32_t row_cycles[ROWS];
static uint32_t led_cycles[ROWS * COLUMNS];
static float levels[ROWS * COLUMNS];

static uint8_t drawing[COLUMNS];
static int has_drawing;

static int player_led_on[PLAYER_LEDS];
static avr_cycle_count_t levels_since;

static uint8_t pressed_buttons;

/* Adds the time since the last call to the LEDs that are on. */
static void count_matrix(void)
{
    uint32_t cycles = (uint32_t)(avr->cycle - since);

    since = avr->cycle;
    if (off) {
        return;
    }
    for (int row = 0; row < ROWS; row++) {
        if (!(latched >> row & 1)) {
            continue;
        }
        row_cycles[row] += cycles;
        for (int column = 0; column < COLUMNS; column++) {
            if (latched >> (ROWS + column) & 1) {
                led_cycles[row * COLUMNS + column] += cycles;
            }
        }
    }
}

static void data_hook(avr_irq_t *irq, uint32_t value, void *param) { data = value & 1; }

static void clock_hook(avr_irq_t *irq, uint32_t value, void *param)
{
    if (value && !clock) {
        shifted = shifted << 1 | data;
    }
    clock = value;
}

/* The line switches the outputs off while it is high. Its rising edge is also the latch. */
static void output_hook(avr_irq_t *irq, uint32_t value, void *param)
{
    count_matrix();
    if (value && !off) {
        latched = shifted;
    }
    off = value;
}

static void count_players(void)
{
    uint32_t cycles = (uint32_t)(avr->cycle - since);

    since = avr->cycle;
    for (int led = 0; led < PLAYER_LEDS; led++) {
        led_cycles[led] += player_led_on[led] ? cycles : 0;
    }
}

static void player_led_hook(avr_irq_t *irq, uint32_t value, void *param)
{
    count_players();
    player_led_on[irq->irq - FIRST_LED_PIN] = value;
}

static void on_pin(int pin, avr_irq_notify_t hook)
{
    avr_irq_register_notify(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('B'), pin), hook, NULL);
}

static int init(const char *mcu)
{
    avr = avr_make_mcu_by_name(mcu);
    if (!avr) {
        return -1;
    }
    avr->frequency = FREQUENCY;
    avr_init(avr);
    avr->run_cycle_limit = RUN_CYCLES;
    return 0;
}

/* Presses or releases a button. A button connects its pin to ground. */
EMSCRIPTEN_KEEPALIVE void demo_press(int button, int pressed)
{
    uint8_t mask = ((1 << BUTTONS) - 1) << FIRST_BUTTON_PIN;
    uint8_t bit = 1 << (FIRST_BUTTON_PIN + button);

    pressed_buttons = pressed ? pressed_buttons | bit : pressed_buttons & ~bit;
    /* simavr sets the inputs to this value again at each write to the port. */
    avr_ioport_external_t external = {.name = 'D', .mask = mask, .value = mask & ~pressed_buttons};
    avr_ioctl(avr, AVR_IOCTL_IOPORT_SET_EXTERNAL('D'), &external);
    avr_raise_irq(avr_io_getirq(avr, AVR_IOCTL_IOPORT_GETIRQ('D'), FIRST_BUTTON_PIN + button), !pressed);
}

EMSCRIPTEN_KEEPALIVE int demo_init_matrix(void)
{
    if (init("attiny85") < 0) {
        return -1;
    }
    on_pin(DATA_PIN, data_hook);
    on_pin(SCK_PIN, clock_hook);
    on_pin(OE_PIN, output_hook);
    return 0;
}

EMSCRIPTEN_KEEPALIVE int demo_init_players(void)
{
    if (init("at90s1200") < 0) {
        return -1;
    }
    for (int led = 0; led < PLAYER_LEDS; led++) {
        on_pin(FIRST_LED_PIN + led, player_led_hook);
    }
    for (int button = 0; button < BUTTONS; button++) {
        demo_press(button, 0);
    }
    return 0;
}

EMSCRIPTEN_KEEPALIVE uint8_t *demo_flash(void) { return avr->flash; }

/* Runs the AVR for a number of cycles. Returns 0 when the AVR stops. */
EMSCRIPTEN_KEEPALIVE int demo_run(uint32_t cycles)
{
    run_until += cycles;
    while (avr->cycle < run_until) {
        int state = avr_run(avr);

        if (state == cpu_Done || state == cpu_Crashed) {
            return 0;
        }
        /* At the start of gameLoop() the firmware does not use the matrices. */
        if (has_drawing && avr->pc == GAME_LOOP) {
            memcpy(avr->data + MATRIX, drawing, COLUMNS);
            memcpy(avr->data + MATRIX_NEW, drawing, COLUMNS);
            has_drawing = 0;
            avr->run_cycle_limit = RUN_CYCLES;
        }
    }
    return 1;
}

/* Returns the cells of the Game of Life in the RAM: a byte for each column. */
EMSCRIPTEN_KEEPALIVE uint8_t *demo_cells(void) { return avr->data + MATRIX; }

/* Returns the buffer for new cells. demo_run() copies them to the RAM. */
EMSCRIPTEN_KEEPALIVE uint8_t *demo_draw(void)
{
    has_drawing = 1;
    avr->run_cycle_limit = 1; /* To stop at each instruction */
    return drawing;
}

/* Returns the brightness of each LED of the matrix since the last call, from 0 to 1. The brightness is
   the part of the time that the row was on. A row that was not on keeps its brightness. */
EMSCRIPTEN_KEEPALIVE float *demo_matrix_levels(void)
{
    count_matrix();
    for (int led = 0; led < ROWS * COLUMNS; led++) {
        uint32_t cycles = row_cycles[led / COLUMNS];

        if (cycles) {
            levels[led] = (float)led_cycles[led] / cycles;
        }
    }
    memset(row_cycles, 0, sizeof(row_cycles));
    memset(led_cycles, 0, sizeof(led_cycles));
    return levels;
}

/* Returns a bit for each LED of the players that is on now. */
EMSCRIPTEN_KEEPALIVE int demo_player_leds(void)
{
    int leds = 0;

    for (int led = 0; led < PLAYER_LEDS; led++) {
        leds |= player_led_on[led] << led;
    }
    return leds;
}

/* Returns the part of the time that each LED of the players was on since the last call. */
EMSCRIPTEN_KEEPALIVE float *demo_player_levels(void)
{
    uint32_t cycles = (uint32_t)(avr->cycle - levels_since);

    count_players();
    for (int led = 0; led < PLAYER_LEDS; led++) {
        levels[led] = cycles ? (float)led_cycles[led] / cycles : 0;
    }
    memset(led_cycles, 0, sizeof(led_cycles));
    levels_since = avr->cycle;
    return levels;
}
