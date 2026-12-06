# Error board (ACDT C6) — ten mistakes we made and what changed

Short version of `failure_log.md` for the showcase table. Only things that really happened. Rows 1–5 are development-time problems already recorded in this repository's history and documents; check each against your own memory before showing it, and replace any that the team does not recognise.

| # | What went wrong | How we noticed | Cause | What we changed | Evidence |
| --- | --- | --- | --- | --- | --- |
| 1 | iPhone and Galaxy recordings disagreed (acceleration sign opposite) | Recordings from the two phones looked mirrored during training | iOS reports acceleration with the opposite sign | One normalising function used by the phone and the training tools; raw CSV left untouched | `src/core/device.js`, `tests/device.test.js` |
| 2 | Buildings flickered and the 영차영차 screen lagged | Seen on the laptop screen | Paint order did not follow depth after the road wrapped; too many 3D layers | Depth re-ranking on wrap, one tile per building | commit history, `src/screen/scenes.js` |
| 3 | The delivered energy orb did not sit in the empty roof slot | Seen on the bus scene | Slot positions were guessed | Measured from the picture, slots tied to the bus body | `src/screen/scenes.js` |
| 4 | The received Edge Impulse model could not be used | Checking the model file | It has 2 classes and unknown labels; the game needs 5 | Model gate left off until a 5-class model was trained in this repo | `docs/RUBRICS.md` C3, `model/model_card.md` |
| 5 | Water jet did not follow the turning direction | Play test | The jet was a fixed picture | Jet drawn in code, aimed by signed rotation | `src/core/game.js` (`aim`) |
| 6 | [[TODO: from the peer test]] | | | | |
| 7 | [[TODO: from recording sessions]] | | | | |
| 8 | [[TODO: from the 30 trials]] | | | | |
| 9 | [[TODO: from the 60-minute run]] | | | | |
| 10 | [[TODO]] | | | | |
