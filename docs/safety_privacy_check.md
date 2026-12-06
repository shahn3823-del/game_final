# Safety and privacy check (ACDT C6, non-negotiable rules 5–7)

## Privacy by design (true of the code as it is)

| Item | Status | Where |
| --- | --- | --- |
| No camera or microphone is used | Yes | The phone page requests only motion sensors and Bluetooth |
| Stored data | IMU values and judgement logs only | `data/raw/*.csv`, `logs/loop_log_*.csv` |
| Identity | `P1`–`P6` only, no names or student numbers in any file | file names, logs |
| What leaves the phone | Game state (scene, progress, energy count) to the laptop screen through an MQTT relay. No sensor samples, no identity | `src/shared/` transport, protocol v2 |
| Inference | On the phone only. The laptop only draws | `src/phone/`, `src/core/gate.js` |
| Raw recordings in the public repo | No (`.gitignore`) | |

Open point: the development relay is a public MQTT broker. Anyone who knows the topic could read the game state (not personal data). [[TODO: keep for the demo, or note the private relay used]]

## Fail-safe behaviour (default: add nothing)

| Condition | Behaviour | Automatic test | Tested on the real device |
| --- | --- | --- | --- |
| Model confidence below 0.6 | Gate stays closed | `tests/gate.test.js` | [[TODO: date / trial no.]] |
| Sensor gap over 250 ms | Queue cleared, gate closed | `tests/gate.test.js` | [[TODO]] |
| Model missing or no result | Falls back to the rules | `tests/gate.test.js` | [[TODO]] |
| Card reader disconnects | Game continues, reconnect offered | `tests/m1.test.js` | [[TODO]] |

## Physical safety

| Risk | Mitigation | Checked |
| --- | --- | --- |
| Dizziness from turning | Short exhibit (ends by itself), either direction counts, no speed reward | [[TODO]] |
| Cover or phone mount catching fingers, wheels or clothes | [[TODO: what was done]] | [[TODO]] |
| Phone falling off | [[TODO]] | [[TODO]] |
| Cables and board | Inside the UNO box, 5 V only | [[TODO]] |
| Hazards during testing | Tests done by adult team members only; no child was exposed. "Being pushed" trials at walking pace in a clear room | [[TODO: date]] |

## Approval

- Homeroom professor safety/privacy check before recording people: [[TODO: date, name of the professor, how it was confirmed]]
