# AVR demo board browser demo

Try it: <https://atoomnetmarc.github.io/AVR-demo-board/>

This demo runs the firmware of two demo boards on a simulated AVR in the browser:

| Program            | Board     | Simulated chip | Source                                                            |
| ------------------ | --------- | -------------- | ----------------------------------------------------------------- |
| Game of Life       | AT90S2323 | ATtiny85       | [game-of-life](../at90s2323/Firmware/game-of-life)                 |
| Text scroller      | AT90S2323 | ATtiny85       | [matrix-text-scroller](../at90s2323/Firmware/matrix-text-scroller) |
| Reaction Time Game | AT90S1200 | AT90S1200      | [Reaction Time Game](../at90s1200/Firmware/Reaction%20Time%20Game) |

simavr has no AT90S2323. The ATtiny85 has the same pins and runs the same source code.

## Build and run

You need avr-gcc with avr-libc, [Emscripten](https://emscripten.org/) and the `EOL` branch of [simavr](https://github.com/buserror/simavr/tree/EOL). Clone simavr next to this repository, or set `SIMAVR` to the absolute path of the folder `simavr` in another checkout. `EMCC` sets another Emscripten compiler. Run in this folder:

```sh
./build.sh
python3 -m http.server -d dist
```

Open <http://localhost:8000>.

## Test

`node test.mjs` tests the build: it reads the simulated LEDs and compares them with the rules of the game.

## Publish

GitHub Pages shows the branch `gh-pages`. Each publication replaces its one commit:

```sh
./build.sh
touch dist/.nojekyll
git -C dist init -b gh-pages
git -C dist add .
git -C dist commit -m "Publish demo"
git -C dist push --force "$(git remote get-url origin)" gh-pages
```

## How it works

`src/demo.c` connects simavr to the parts of the boards. It simulates the chain of three shift registers and measures how long each LED is on, so the picture comes from the three I/O pins.

The page shows the reaction times of the Reaction Time Game in simulated time: from the moment that the blue LEDs go off to the press. The firmware decides who wins.

When the visitor draws, the page pauses the chip. Then it writes the cells to the RAM of the chip. The firmware is the same as on the real board.

`images/render.sh` renders the boards from the KiCad files.

## License

The files in this folder have the license of this repository, Apache-2.0. simavr is GPL-3.0, so the compiled `emulator.wasm` is available under the GPL-3.0. Its source is this repository and the `EOL` branch of simavr. The folder `dist/licenses` contains the license texts.
