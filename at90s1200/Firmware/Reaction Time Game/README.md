# Reaction Time Game

2 players battle for the fastest reaction time. The game starts automatically when you power on the MCU. Press your button when the blue LED turns off. This happens after a random amount of time.

The LEDs show the result for a few seconds:

- Fastest player: green.
- Slowest player: red.
- Both players equally fast: both green. This can happen because the game samples the buttons 1000 times a second.
- Nobody reacts: both red.
- Pressed too early? Red.

A button press generates the randomness.

State machine:\
![](statemachine.svg)

I wrote this game in GCC assembly specifically for the RAM-less AT90S1200, but it also works on newer pin-compatible AVR parts.

| MCU           | tested?                   |
| --            | --                        |
| AT90S1200     | :ballot_box_with_check:   |
| AT90S2313     | :ballot_box_with_check:   |
| ATtiny2313    | :ballot_box_with_check:   |
| ATtiny2313A   | :black_square_button:     |
| ATtiny4313    | :black_square_button:     |

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
