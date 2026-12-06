# Labelling protocol (ACDT C2)

Labels are assigned **by instruction, not by hand**: the recording page (`/record/`) tells the person what to do and when, and the label is derived from the file number and the time alone (`seqPlan` in `src/core/recording.js`; the recorder and the training tools call the same function). The CSV has no label column.

## Classes

| Class | Definition | Example | Not this class |
| --- | --- | --- | --- |
| `pump` | Rocking the chair forward and back repeatedly with the wheels (영차영차 motion) | 1 push-pull per second, a few cm each way | One long push forward → `move` |
| `spin` | Turning the chair continuously in one direction (물이퐁퐁 motion) | Half a turn or more without reversing | Left-right-left → `dance` |
| `dance` | Wiggling: turning left and right alternately | About one left-right cycle per second | Keeps going one way → `spin` |
| `move` | Travelling: someone pushes the chair, or the person wheels across the room | Straight line with small steering | Short back-and-forth in place → `pump` |
| `still` | Sitting without moving the chair. Talking, hand gestures, shifting in the seat are allowed | | Any wheel movement |

## One file (60 s, style `seq`)

- 5 slots of 12 s. Each slot = 2 s ready (the next action's name is shown) + 10 s action.
- Order rotates with the file number (file 1 starts with pump, file 2 with spin, …) so each action sits in each position once per 5 files.
- Intensity by file number: 1–5 normal, 6–10 fast and large, 11–15 small and clumsy.
- Labelled time: the 10 s action minus the first 1.0 s (reaction time) and the last 0.25 s. Windows are 2 s with 0.5 s hop and never cross a slot → 14 windows per action, 70 per file.

## Before each session

Placement check on `/record/` must be green (flat ≤ 15°, forward axis, turn axis). Phone lies flat, landscape.

## Edge cases

- Started late, did the wrong action, or stopped early → **do not save; record again** (labels come from time only).
- Phone slipped or tilted mid-file → discard.
- Sampling below 45 Hz or a gap over 200 ms → excluded automatically by `npm run qa` (listed with the reason in `out/qa.md`).
- `move` needs a second person to push; if nobody is available the person wheels themselves and this is noted in the session notes.

## Agreement check

`npm run labelcheck` draws signal plots for a random 10% of accepted files (at least 12) with the file names hidden. A team member who did not record those files writes the action for each 12 s slot from the plot alone. `npm run labelcheck -- --score` compares with the instructed labels and writes the agreement rate and Cohen's κ to `out/labelcheck/agreement.md`. Disagreements are listed there; a file whose plot clearly contradicts the instruction is removed and the removal is noted in the data sheet.
