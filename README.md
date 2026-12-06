# Mini Poop-Bus (G28)

A wheelchair cover with a phone that turns the chair's motion into the input for two exhibits of "뿜뿜! 펀 에너지" (Seoul Children's Museum, 2F). The phone senses, infers and decides; the laptop at the exhibit only draws.

Live: https://shahn3823-del.github.io/game_final/ (one page linking everything)

## Quick start without any hardware (about 2 minutes)

```
npm install
npm run dev
```

Open two tabs on the same computer:

1. `http://localhost:5173/screen/?station=all` — the exhibit screen
2. `http://localhost:5173/phone/?sim=1` — the phone; open "조원용" and use the buttons (start an exhibit instead of a card, simulated rocking and turning) to play from the start to the bus delivery

`npm test` runs the automatic tests (core logic, gate and fail-safes, transport, training tools).

## With the real device

Phone (Android Chrome, flat, landscape): open `/phone/` → 조원용 → allow sensors → connect the card reader. Laptop: `/screen/?station=yeongcha`, `water` or `bus`. Hardware and wiring: `device/README.md`.

## Reproducing the numbers

| Step | Command | Output |
| --- | --- | --- |
| Record | `/record/` on the phone → CSVs into `data/raw/` | |
| Quality check | `npm run qa` | `out/qa.md`, `out/manifest.csv` |
| Label double check | `npm run labelcheck`, then `-- --score` | `out/labelcheck/` |
| Train (held-out person fixed first) | `npm run train -- --test P6` | `public/model/model.json`, `out/train_report.md`, `model/model_card.md` |
| Locked test, once | `npm run evaluate` | `out/test_report.md`, `data/TEST_OPENED.json` |
| Live trials | phone → 조원용 → 측정, logs into `logs/` → `npm run loop-stats` | `out/loop_stats.md` |
| What is still missing for submission | `npm run submit-check` | `out/submit_check.md` |

`npm run sim` makes clearly marked **practice** data in `sim/` to try the tools. It never touches the real paths and its numbers are not results.

## Map

```
src/core/     pure logic: counters, features, forest, gate (decision), game state
src/phone/    sensing, card reader (BLE), inference, gauge
src/screen/   exhibit scenes (drawing only)
src/record/   recording page for training data
baseline/     non-ML rule baseline
tools/        qa, train, evaluate, labelcheck, loop-stats
data/         data sheet, labelling protocol (raw CSVs are not public)
model/        model card
device/       hardware
docs/         final report, declaration, failure log, safety/privacy check, measuring guide
logs/         loop logs (one row per decision)
```
