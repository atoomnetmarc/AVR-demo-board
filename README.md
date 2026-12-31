Try the boards in your browser: <https://atoomnetmarc.github.io/AVR-demo-board/>. The demo runs the firmware of the AT90S1200 and AT90S2323 boards on a simulated chip. See [how it works](demo/README.md).

# AT90S1200

Demo board for the 20-pin AT90S1200 and AT90S2313 microcontrollers.

Yes, these chips are old. Arduino was not a thing back then. The AT90S1200 on the PCB is the first microcontroller I bought and programmed. Its date code is 1998 week 40. I wrote software for it in assembler with AVR Studio (4?) and programmed it with the [Handyman programmer and software made by Elektor](https://www.elektormagazine.com/magazine/elektor-199712/33974).

For about 20 years I only used this AT90S1200 on breadboards. Now it has its own PCB.

![](at90s1200/Kicad/at90s1200-pcb.jpg)

Like the silkscreen pinout? [Here](AVR%20overview.md) is a complete(-ish) overview of all known pin-compatible AT90S* microcontrollers and their pin functions.

# AT90S2323

The AT90S2323 is an 8-pin microcontroller with a whopping 3 I/O pins. I believe this is the first 8-pin AVR.

One day I found some on eBay, bought them and created this demo board to show what the chip can do: control 128 LEDs with 3 I/O pins. The 3 I/O pins drive 3 shift registers, which drive the LEDs in a 16x8 configuration. Shift registers need 4 signals: DATA, CLK, RCLK and OE. I tied RCLK and OE together to bring that down to 3.

https://user-images.githubusercontent.com/48124268/116798381-1cadf400-aaef-11eb-9674-959b9dbc6236.mp4

# AT90S8535

The AT90S8535 and the AT90S8515 are among the first 40-pin AVR microcontrollers from Atmel. There was also a version of the AT90S8535 with 4K flash, but it seems to have been short-lived, if it existed at all.

This board connects all pins of the microcontroller to mostly PMOD-compatible connectors. I say "mostly" because, if I understand correctly, PMOD IO and VCC should normally be 3.3V. This board has both 5V and 3.3V PMOD connectors.

All pin-compatible microcontrollers fit. Some connectors have an extra use, depending on the microcontroller:

- ATmega163 or newer: you can use J8 as a 5V I2C PMOD connector.
- ATmega8535: you can use J5 as a 3.3V HW SPI PMOD connector.
- ATmega323 or newer: you can use EXP as a JTAG connector.

On the back of the PCB is a SOT-23 voltage monitor that works as a brown-out detector (BOD). Unlike newer parts, the AT90S8535 does not have a built-in BOD.

More information about this board: [README.md](at90s8535/README.md)

![](at90s8535/Kicad/at90s8535.jpg)

# Programming vintage AVRs in 2023

## Programmer

Make an [Arduino-as-ISP-shield](https://github.com/atoomnetmarc/Arduino-as-ISP-shield), then use AVRDUDE or [AVRDUDESS](https://blog.zakkemble.net/avrdudess-a-gui-for-avrdude/) to program the .hex file. This works under Windows 10.

AVRDUDE 6.3 cannot program the AT90S2323, because it wrongly assumes that this chip is the same as an AT90S2343. To fix this, edit avrdude.conf and add the contents of [avrdude-at90s2323.conf](avrdude-at90s2323.conf) just below the AT90S2343 section. This new section is a copy of the AT90S2343 section with one change: the chip signature.

## AVR Studio 4.19

Use the ancient [AVR Studio v4.19.730](https://www.microchip.com/mplab/avr-support/avr-and-sam-downloads-archive) to compile programs for the old AT90S* AVRs.

To compile C programs, use one of these compilers:

- The simplest solution is an [updated GCC](https://blog.zakkemble.net/avr-gcc-builds/). It contains GCC version 12 and compiles programs for the old AT90S* chips in AVR Studio 4.19.
- You can still use [WinAVR-20100110-install.exe](https://sourceforge.net/projects/winavr/files/WinAVR/20100110/), which contains ~~an old~~ a mature GCC version 4.3. To make it work, you need to [fix some incompatibilities with Windows 10](https://www.avrfreaks.net/s/topic/a5C3l000000USrIEAW/t124726).

## Visual Studio Code + PlatformIO

I was pleasantly surprised to find out that you can also compile C programs with VSCode and PlatformIO. For an example of how to configure PlatformIO, see the firmware directory of the AT90S2323 or [the PlatformIO example native-blink](https://github.com/platformio/platform-atmelavr/tree/develop/examples/native-blink).

You can even program the AT90S1200 in assembler with VSCode and PlatformIO! Have a look at my PlatformIO [blink](at90s1200/Firmware/blink/) project. You can also program the ATtiny2313 with the same assembler code (and some `#if defined` macros) and debug it with Microchip Studio.

[![License](https://img.shields.io/badge/License-Apache%202.0-blue.svg)](https://opensource.org/licenses/Apache-2.0)
