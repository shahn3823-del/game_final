# Device

| Part | Role | Where the code is |
| --- | --- | --- |
| Android phone (Chrome), flat and landscape on the cover | Sensing, inference, decision, gauge, sound, vibration | `src/phone/`, `src/core/` (served at `/phone/`) |
| Arduino UNO + RFID-RC522 + HM-10 (BLE) + level shifter | Reads the exhibit card and sends `UID: A1 3C 4E 07\r\n` over BLE (service 0xFFE0, characteristic 0xFFE1) | Sketch and wiring table: `docs/RFID_HANDOFF_v1.1.md` sections 3–5 |
| 3 cards | 1 영차영차, 2 bus delivery, 3 물이퐁퐁 | UID table in the same document |
| Laptop at each exhibit | Draws the exhibit scene from the game state. No inference | `src/screen/` (served at `/screen/?station=...`) |

Full parts list and how the motion is read: `docs/DEVICES_AND_TRAINING.md` sections 2–3.

## To add before submission

- [[TODO: `RFID_BLE_Test.ino` copied into this folder (the sketch is fixed; do not edit it)]]
- [[TODO: wiring diagram or photo of the UNO box]]
- [[TODO: photo of the phone mount on the cover]]

What has and has not been confirmed on real hardware: `docs/DEVICE_CHECKLIST.md`.
