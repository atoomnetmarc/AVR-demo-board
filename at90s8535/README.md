# MightyCore

You can use [MightyCore](https://github.com/MCUdude/MightyCore) to program a supported MCU with the Arduino IDE or PlatformIO. Supported are the ATmega8535, ATmega16, ATmega32, ATmega164, ATmega324, ATmega644 and ATmega1284.

To use the board as an Arduino board, you must first burn a bootloader:

1. Burn the bootloader with the Arduino IDE. Follow the instructions on the [MightyCore GitHub page](https://github.com/MCUdude/MightyCore).
2. To check the bootloader, compile the blink sketch and upload it to the board with the [USB UART PMOD](https://github.com/atoomnetmarc/PMOD-USB-UART) (or your own compatible serial cable). After the upload, LED D8 should blink.

# AT90S4434 or AT90S8535

These old MCUs do not have bootloader capability and are not supported by [MightyCore](https://github.com/MCUdude/MightyCore). Program them with an AVR programmer connected to the ISP header.

# ATmega163 or ATmega323

The ATmega163 and ATmega323 are also not supported by [MightyCore](https://github.com/MCUdude/MightyCore). These MCUs do have bootloader capability, but [Optiboot](https://github.com/Optiboot/optiboot) does not support them.

As of 2023-05, you can program them through the ISP header, just like the AT90S8535.
