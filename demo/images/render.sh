#!/bin/sh
# Render the boards in www/images from the PCBs. Needs KiCad 10 and ImageMagick.
set -eu

cd "$(dirname "$0")"
BUILD=../build/images
SOCKET='Package_DIP.3dshapes/DIP-20_W7.62mm_Socket.step"'
CHIP='(model "${KICAD10_3DMODEL_DIR}/Package_DIP.3dshapes/DIP-20_W7.62mm.step" (offset (xyz 0 0 4.5)) (scale (xyz 1 1 1)) (rotate (xyz 0 0 0)))'
STACKUP='(stackup (layer "F.Mask" (type "Top Solder Mask") (color "#0A3A96F2") (thickness 0.01)) (layer "F.Cu" (type "copper") (thickness 0.035)) (layer "dielectric 1" (type "core") (thickness 1.51) (material "FR4")) (layer "B.Cu" (type "copper") (thickness 0.035)) (layer "B.Mask" (type "Bottom Solder Mask") (color "#0A3A96F2") (thickness 0.01)) (copper_finish "HAL lead-free"))'

mkdir -p $BUILD
for board in at90s2323 at90s1200; do
  # A copy of the board in blue, with the models of KiCad 10, the colors of the real LEDs and a chip in the socket
  sed 's/KICAD6_3DMODEL_DIR/KICAD10_3DMODEL_DIR/
    s/\.wrl"/.step"/
    s/LED_D3.0mm_IRGrey.step/LED_D3.0mm_Blue.step/
    s/LED_D5.0mm.step/LED_D5.0mm_Green.step/' ../../$board/Kicad/$board.kicad_pcb |
    awk -v socket="$SOCKET" -v chip="$CHIP" -v stackup="$STACKUP" \
      'index($0, socket) { print chip } { print } /^  \(setup/ { print stackup }' > $BUILD/$board.kicad_pcb
  for quality in basic high; do
    kicad-cli pcb render --use-board-stackup-colors --side top --background transparent -w 1400 --height 1400 \
      --quality $quality -o $BUILD/$quality.png $BUILD/$board.kicad_pcb
  done
  # The high quality has shadows next to the board. The basic quality gives the edge of the board.
  magick $BUILD/high.png -crop "$(magick $BUILD/basic.png -format '%@' info:)" +repage -quality 88 ../www/images/$board.webp
done
