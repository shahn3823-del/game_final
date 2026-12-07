# Labelling protocol (ACDT C2)

Labels are assigned **by instruction, not by hand**: the recording page (`/record/`) tells the person what to do and when, and the label is derived from the file number and the time alone (`seqPlan` in `src/core/recording.js`; the recorder and the training tools call the same function). The CSV has no label column.

## Classes

| Class | Definition | Example | Not this class |
| --- | --- | --- | --- |
| `pump` | Rocking the chair forward and back repeatedly with the wheels (영차영차 motion) | 1 push-pull per second, a few cm each way | One long push forward → `move` |
| `dance` | Turning the chair left and right alternately in place (물이퐁퐁 motion) | About one left-right cycle per second | Keeps turning one way for a full turn → not recorded (class removed 12/7) |
| `move` | Travelling: someone pushes the chair, or the person wheels across the room | Straight line with small steering | Short back-and-forth in place → `pump` |
| `still` | Sitting without moving the chair. Talking, hand gestures, shifting in the seat are allowed | | Any wheel movement |

The earlier `spin` class (one full turn in one direction) was removed on 12/7: the game has two exhibits, 영차영차 (forward-back) and 물이퐁퐁 (left-right), so the classes are the two game actions plus two the game must ignore.

## One file (60 s, style `seq`)

- 4 slots of 15 s. Each slot = 2 s ready (the next action's name is shown) + 13 s action.
- Order rotates with the file number (file 1 starts with pump, file 2 with dance, …) so each action sits in each position once per 4 files.
- Intensity by file number: 1–4 normal, 5–8 fast and large, 9–12 small and clumsy.
- Labelled time: the 13 s action minus the first 1.0 s (reaction time) and the last 0.25 s. Windows are 2 s with 0.5 s hop and never cross a slot → 20 windows per action, 80 per file.

## Before each session

Placement check on `/record/` must be green (flat ≤ 15°, forward axis, turn axis). Phone lies flat, landscape.

## Edge cases

- Started late, did the wrong action, or stopped early → **do not save; record again** (labels come from time only).
- Phone slipped or tilted mid-file → discard.
- Sampling below 45 Hz or a gap over 200 ms → excluded automatically by `npm run qa` (listed with the reason in `out/qa.md`).
- `move` needs a second person to push; if nobody is available the person wheels themselves and this is noted in the session notes.

## Agreement check

`npm run labelcheck` draws signal plots for a random 10% of accepted files (at least 12) with the file names hidden. A team member who did not record those files writes the action for each 15 s slot from the plot alone. `npm run labelcheck -- --score` compares with the instructed labels and writes the agreement rate and Cohen's κ to `out/labelcheck/agreement.md`. Disagreements are listed there; a file whose plot clearly contradicts the instruction is removed and the removal is noted in the data sheet.
