- https://github.com/FabianRig/ArduinoMoonBoardLED/tree/24e87b29fe46c8ca03b57f0fc60eb1bf78702772
- https://github.com/AlessandroAvi/Moonboard_controllerLED/tree/e1052b74536f67d0537b601f73036a4e71f51b0d
- https://github.com/1-max-1/fake_kilter_board/tree/9e1b218678b2ff39173579adacf26ed720574501
- https://github.com/Stevie-Ray/hangtime-arduino-kilterboard/tree/47862943e0eb0d0742ede39d3778d367e7a49c3f
- https://github.com/Stevie-Ray/hangtime-grip-connect/tree/50229ecebd2157cb22a7bf2516700108402c7e09
- https://github.com/e-sr/moonboard/tree/ccd78f587ab189acea6dd7ce8a6d4f086f65db69
- https://github.com/FabianRig/ArduinoMultiUserHardwareBLESerial/tree/e365f1f6a54ecf2a656fdfc04e92b0b7411758bd

## Aurora

See fake_kilter_board README and fakeAuroraBoard_processing/DataDecoder.pde for framing and replacement semantics. Grip Connect skills/grip-connect/SKILL.md, examples/aurora/src/device.ts and packages/core/src/models/device/aurora.model.ts describe AuroraBoard.led and its serialized 20-byte writes. We encode independently to control cancellation and measure whole messages across both families. Filter advertisement 4488B571-7806-4DF6-BCFF-A2897E4953FF. Both families use UART service 6E400001-B5A3-F393-E0A9-E50E24DCCA9E and RX 6E400002-B5A3-F393-E0A9-E50E24DCCA9E.

Each packet is 01, body length, complemented low byte of body sum, 02, body, 03. Body up to 255 bytes. API 2 (also default for no suffix) uses P alone or N/M/O and low position byte then RGB222 above two high position bits. @3 uses T or R/Q/S then little endian uint16 and RGB332. An empty single packet requests clear. Test vectors use these rules including T + 0x1234 red. No delta frames.

hangtime-arduino-kilterboard fakeAuroraBoard_processing/LEDPositionParser.pde and data/database.db yield 323 distinct bolt coordinates for product 1, layout 1, size 10, set 1. Screen rows descend from y=152 to 8. No screw-ons. getBoardDetails.py needs account access and is unnecessary here. Homewall and other layouts require a custom position map. Arduino + Processing can exercise decoding before a gym trial.

## MoonBoard

Target FabianRig src/main.cpp, src/config.h and platformio.ini with HardwareBLESerial.h (write without response). Lowercase l# then comma-separated S green, P blue, E red with decimal hold numbers, final #. Strip cleared before repaint. Empty l## inferred from empty token and Show path, verify before use. Mini must be configured on controller. Ignore extended roles and optional dual LEDs. A1=0, A18=17, B18=18, B1=35 for standard, alternating columns per e-sr ble/moonboard_app_protocol.py. Firmware maps holds to strip offsets. Tests use these indices and parser grammar.

Exclude e-sr Pi firmware despite same UART in ble/moonboard_BLE_service.py. It uses M flags for Mini, different defaults in led/moonboard.py and empty token indexing can fail. Its doc, scripts and services cover installation. AlessandroAvi README describes a separate STM32 companion app. No generic UART or official firmware compatibility assumed. See HARDWARE_TESTING.md for pending verification.
