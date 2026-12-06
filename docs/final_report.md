# Mini Poop-Bus: wheelchair motion as the input to museum exhibits — Final report (G28)

Target length 8–12 pages. Every number comes from a file in `out/` or `logs/`; the file is named next to each blank. `[[TODO]]` = not measured or not written yet. Sections 3 and the method parts of 4–6 describe the code as it is and can stay; check them once against the final build.

## 1. Summary (1 page)

- Problem: at "뿜뿜! 펀 에너지" (Seoul Children's Museum, 2F) the exhibits are driven by stepping and hand pumping. A child in a wheelchair watches instead of playing.
- What we built: a cover on the wheelchair ("mini poop-bus") holding an Android phone. A card at the exhibit starts that exhibit's game; the phone reads the chair's motion, decides on the phone whether the child is doing the exhibit's motion, and drives sound, vibration and the exhibit screen.
- Closed loop: Sense (IMU 60 Hz) → Learn (5-class random forest on 2 s windows) → Decide (confidence gate, fail-safe "add nothing") → Act (sound, vibration, exhibit screen) → Measure (one log row per 0.5 s decision, rule baseline run in shadow).
- Headline result: [[TODO: model macro F1, baseline macro F1, difference with 95% interval — out/test_report.md]]
- Live result: [[TODO: completion rate, first-credit latency median / p95, false credits per hour, uptime — out/loop_stats.md]]
- Main limits: adults on a school chair, not children in wheelchairs; not recorded in the museum.

## 2. Problem and user

[[TODO: user, place, moment with field evidence (photo, quote, note) — reuse the STDT research.]]

Decision sentence, metric, target and error costs: see `docs/declaration.md` (declared on [[TODO: date]], before the first recording on [[TODO: date]]).

## 3. System

### 3.1 Loop

```
phone (edge device)                                         laptop at the exhibit
IMU 60 Hz → normalise (iOS/Android) → counters ─┐
                                   → 48 features → forest ─┤→ gate (0.5 s) → game state ──MQTT──→ draws the exhibit scene
RFID card (UNO + RC522 + HM-10, BLE) → which exhibit ─────┘        │
                                                                   └→ sound + vibration on the phone, loop_log row
```

### 3.2 Hardware

Android phone (sensing, inference, decision), Arduino UNO + RC522 + HM-10 with a level shifter (card reader over BLE, service 0xFFE0 / characteristic 0xFFE1), 3 cards, one laptop per exhibit screen. Wiring and parts: `device/README.md`. [[TODO: photo of the box and the mount]]

### 3.3 Decision logic (all in `src/core/gate.js`)

- Every 0.5 s the gate asks: is the child doing the motion this exhibit asks for (pump at 영차영차, spin at 물이퐁퐁)?
- Open only if the model's probability for that motion ≥ 0.6. When it opens, motion counted in the last 3 s is credited retroactively; older counts are dropped.
- The rule baseline (mean rotation ≥ 40 °/s → spin; ≥ 2 pump counts in 2 s → pump) runs on the same input every cycle. Its decision is logged next to the model's but does not drive the output.
- Thresholds in use: [[TODO: copy the final values and cite docs/calibration_log.md]]

### 3.4 Fail-safe (default: add nothing)

Low confidence → closed. Sensor gap > 250 ms → queue cleared, closed. Model missing → rules. Card reader lost → game continues, reconnect. Each has an automatic test (`tests/gate.test.js`, `tests/m1.test.js`); device tests in section 7.

### 3.5 Why screens

The original exhibits already have screens; we reproduce their play and replace only the input. The phone shows a gauge only, so the child's eyes stay on the exhibit. Physical output: [[TODO: the team's decision — LED strip on the cover, or sound and vibration as the primary output — and the professor's confirmation]]

## 4. Data

Protocol: `data/labelling_protocol.md`. Data sheet: `data/data_sheet.md`.

- [[TODO: sessions, people, files accepted / excluded, windows per class — out/qa.md, out/manifest.csv]]
- Split by person; one person held out before recording.
- Label agreement: [[TODO: out/labelcheck/agreement.md]]
- Gaps: section 8.

## 5. Model vs. baseline

- Model: random forest on 48 hand-made features of a 2 s window (0.5 s hop), trained in this repository (`npm run train`), runs in the phone's browser as plain JavaScript (`src/core/forest.js`). Why: small data, 5 classes, must run every 0.5 s on a phone with no build step, and every split is inspectable.
- Selection: leave-one-person-out cross-validation on the training people only. [[TODO: table — out/train_report.md]]
- Locked test: one person, opened once ([[TODO: time and count — data/TEST_OPENED.json]]).

| | macro F1 | 95% interval (file bootstrap ×1000) | 5th percentile |
| --- | --- | --- | --- |
| Model | [[TODO]] | | |
| Rule baseline | [[TODO]] | | |
| Model − baseline | [[TODO]] | | |

Source: `out/test_report.md`. Per-class F1 and both confusion matrices: [[TODO: paste]].

Diagnosis: [[TODO: where the model wins or loses and why, from the confusion matrices. If the model does not beat the baseline, say so and explain.]]

## 6. Live performance (Step 4)

Method and its limits: `docs/MEASURE.md`. Source: `out/loop_stats.md`, `out/loop_trials.csv`, logs in `logs/`.

- Staged trials: [[TODO: n ≥ 30 = 6 people × 5 kinds]]
- Unattended run: [[TODO: minutes, uptime, gaps, reader connection, battery start → end]]

| | Actual gate | Rules only (shadow) |
| --- | --- | --- |
| Completion (normal / small) | [[TODO]] | |
| First credit latency, median / p95 | [[TODO]] | |
| Miss rate | [[TODO]] | |
| False credits per minute (still / pushed / other motion) | [[TODO]] | |
| False credits per hour (unattended) | [[TODO]] | |
| Decision time `proc_ms`, median / p95 | [[TODO]] | |

Feedback into the system: [[TODO: what the logs made us change — docs/calibration_log.md. The test-set score was not recomputed.]]

## 7. Safety, privacy, failures

- Privacy and safety: `docs/safety_privacy_check.md`.
- Fail-safe tests on the device: [[TODO]]
- Failures: [[TODO: n]] real failures with cause, fix and retest in `docs/failure_log.md`. The three that changed the design most: [[TODO]]

## 8. Limits, ethics, next steps

- Adults on a school chair; not children, not a wheelchair, not the museum floor. The numbers above do not transfer to children without new data.
- One held-out person: the interval shows file-to-file variation for that person, not person-to-person variation.
- Latency is measured to the decision, not to the sound or the screen.
- [[TODO: anything the team learned about fairness of "no failure" play, dizziness, dependence on a helper]]
- Next: record children with guardians' consent and the museum's approval; a wheelchair-mounted version; [[TODO]]

## 9. Team contribution

| Member | Contribution |
| --- | --- |
| P1 | [[TODO]] |
| P2 | |
| P3 | |
| P4 | |
| P5 | |
| P6 | |

AI tools: [[TODO: how they were used, per course policy]]

## 10. Appendix

Repository map, how to rerun every number (`npm run qa`, `train`, `evaluate`, `labelcheck`, `loop-stats`), log column list (`docs/RUBRICS.md` C5).
