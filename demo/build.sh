#!/bin/sh
# Build the browser demo in demo/dist, see README.md.
# Set SIMAVR and EMCC to use another simavr checkout or Emscripten compiler.
set -eu

cd "$(dirname "$0")"
SIMAVR=${SIMAVR:-$PWD/../../simavr/simavr}
[ -f "$SIMAVR/cores/sim_at90s1200.c" ] || { echo "No EOL branch of simavr in $SIMAVR. Set SIMAVR, see README.md." >&2; exit 1; }

rm -rf dist
mkdir -p build/include
cp -r www dist

# Firmware
for project in game-of-life matrix-text-scroller; do
  source=../at90s2323/Firmware/$project
  avr-gcc -mmcu=attiny85 -DF_CPU=8000000L -Os -fno-reorder-blocks -I"$source/include" "$source"/src/*.c -o "build/$project.elf"
done
source="../at90s1200/Firmware/Reaction Time Game"
avr-gcc -mmcu=at90s1200 -I"$source/include" "$source"/src/*.S -o build/reaction-time-game.elf
for elf in build/*.elf; do avr-objcopy -O binary "$elf" "dist/$(basename "$elf" .elf).bin"; done

# Only two cores. These files replace the generated files of simavr.
cat > build/include/sim_core_config.h <<END
#pragma once
#define CONFIG_SIMAVR_VERSION "demo"
#define CONFIG_AT90S1200 1
#define CONFIG_TINY85 1
END
cat > build/include/sim_core_decl.h <<END
#pragma once
#include "sim_core_config.h"
extern avr_kind_t at90s1200;
extern avr_kind_t tiny85;
#ifdef AVR_KIND_DECL
avr_kind_t *avr_kind[] = {&at90s1200, &tiny85, NULL};
#endif
END

# Emulator
address() { echo "0x$(avr-nm build/game-of-life.elf | sed -n "s/^00[08]0\(....\) . $1\$/\1/p")"; }
sources=$(find "$SIMAVR/sim" -name 'sim_*.c' -o -name 'avr_*.c')
"${EMCC:-emcc}" -O3 -flto -Wno-everything \
  -DGAME_LOOP="$(address gameLoop)" -DMATRIX="$(address matrix)" -DMATRIX_NEW="$(address matrixNew)" \
  -Ibuild/include -I"$SIMAVR/sim" -I"$SIMAVR/sim/avr" -I"$SIMAVR/cores" \
  $sources "$SIMAVR/cores/sim_at90s1200.c" "$SIMAVR/cores/sim_tiny85.c" "$SIMAVR/cores/sim_tinyx5.c" src/demo.c \
  -sMODULARIZE -sEXPORT_ES6 -sENVIRONMENT=worker,node -sFILESYSTEM=0 -sEXPORTED_RUNTIME_METHODS=HEAPU8,HEAPF32 \
  -o dist/emulator.js

mkdir dist/licenses
cp "$SIMAVR/../COPYING" dist/licenses/simavr.txt
cp ../LICENSE dist/licenses/avr-demo-board.txt

echo "Done. Start the demo with: python3 -m http.server -d demo/dist"
