# Data sheet (ACDT C2)

Every count below is copied from `out/manifest.csv`, `out/qa.md` and `out/labelcheck/agreement.md` after running `npm run qa` and `npm run labelcheck -- --score` on the real recordings. Do not type numbers from memory.

## What it is

IMU recordings (acceleration with and without gravity, rotation rate) from a phone lying flat in landscape on a chair, while a team member performs five instructed actions. Collected by the team with the `/record/` page of this repository. No downloaded data.

- Columns: `t_ms, ax_g, ay_g, az_g, ax, ay, az, rot_alpha, rot_beta, rot_gamma, interval_ms` (raw browser values, unmodified; iOS files keep their opposite acceleration sign and are normalised only when read)
- No camera, no microphone, no names. People are `P1`–`P6`.

## Sessions

| Session (date · place) | People | Phone(s) | Chair | Files accepted / recorded |
| --- | --- | --- | --- | --- |
| [[TODO]] | | | | |

## Counts (accepted files only)

| Person | Files | Windows per class | Role (train / held-out test) |
| --- | --- | --- | --- |
| [[TODO: from out/qa.md and data/split.json]] | | | |

## Split

By **person**: one person is held out as the test set, chosen before recording and never used for training, feature choice or threshold tuning (`data/split.json`). Model selection uses leave-one-person-out cross-validation on the others. The test set is opened once by `npm run evaluate`; the time and count are in `data/TEST_OPENED.json`.

## Inclusion and exclusion

- Included: file name follows the rule, ≥ 45 Hz, no gap over 200 ms, placement check passed.
- Excluded files and reasons: [[TODO: copy the excluded rows from out/qa.md, or "none"]]

## Label quality

- Protocol: `data/labelling_protocol.md`.
- Double check: [[TODO: files checked, agreement %, κ — from out/labelcheck/agreement.md]]

## Consent and approval

- Participants are the adult team members only. Consent: [[TODO: how and when]]
- Homeroom professor safety/privacy check: [[TODO: date, who]]

## Known gaps (stated, not hidden)

- School chair with wheels, not a child's wheelchair.
- Adult team members, not children.
- Recorded at [[TODO: place]], not inside the museum.
- [[TODO: number]] phone model(s); other phones may differ in sampling rate and axis sign.
- `move` is short-distance pushing in a room, not a crowded exhibition floor.

## Access

Raw CSVs are not in the public repository. Access link: [[TODO]]
