# Declaration (ACDT C1) — written before data collection

Fill the `[[TODO]]` items with what the team actually posted. If the Slack declaration came after the first recording, write the real dates as they are.

## Decision sentence

When a child in a wheelchair performs the exhibit's motion (rocking back and forth at 영차영차, turning at 물이퐁퐁), the system adds energy to that exhibit's game, **only if** the on-phone model recognises that motion with confidence ≥ 0.6. Otherwise it adds nothing.

- User / place / moment: a child using a wheelchair, Seoul Children's Museum 2F "뿜뿜! 펀 에너지", at an exhibit whose original input (stepping, hand pump) the child cannot use.
- Field evidence: [[TODO: link or page of the field notes / photos / quotes used in the STDT report]]

## Primary metric and target

- Primary metric: **macro F1** over 5 classes (pump, spin, dance, move, still), 2 s windows, on one held-out person (never used for training or tuning).
- Target: [[TODO: the number the team declared, e.g. model macro F1 ≥ ___ and model − baseline > 0 with the 95% interval above 0]]
- Non-ML baseline: fixed rules in `baseline/rules.js`, run on the same windows.
- Hypothesis: the model beats the rules mainly on small, clumsy motions and on "being pushed" (move), where one threshold cannot separate the classes.

## Cost of each error

| Error | What the child experiences | Cost |
| --- | --- | --- |
| Miss (did the motion, no credit) | The game does not respond; the child feels they failed | **Higher.** The play is meant to have no failure |
| False credit (no motion, energy added) | Energy appears while sitting still or being pushed | Lower, but it makes the motion meaningless. Bound: ≤ 2 per minute |

Team decision: [[TODO: confirm or change the bound above, with the date decided]]

## Dates

| Event | Date | Evidence |
| --- | --- | --- |
| Metric and target declared | [[TODO]] | [[TODO: Slack permalink]] |
| First recording session | [[TODO]] | first file date in `out/manifest.csv` |
| Held-out person chosen | [[TODO]] | `data/split.json` |
| Test set opened | [[TODO]] | `data/TEST_OPENED.json` |
