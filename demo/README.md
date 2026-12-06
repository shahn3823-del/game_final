# Demo and showcase kit (ACDT C7)

Put here before the showcase (files are added by the team):

- [[TODO: `demo_video.mp4` — ≤ 3 min, also posted to the team Slack beforehand as the fallback if the live demo fails]]
- [[TODO: `inference_on_device.mp4` — ≤ 60 s showing the decision running on the phone with the laptop screen only drawing (C4)]]
- [[TODO: `slides.pdf` — pitch slides]]
- [[TODO: `poster.pdf` — one page]]

## 3-minute pitch (English), in the order the rubric asks

1. **Problem (30 s)** — who, where, which moment; the decision sentence.
2. **Loop (45 s)** — sense → learn → decide → act → measure; inference on the phone; the gate and its fail-safe default.
3. **Evidence against the baseline (60 s)** — one table: model vs rules on the same locked test person with the 95% interval (`out/test_report.md`); one table from the live trials (`out/loop_stats.md`).
4. **Limits (30 s)** — adults, school chair, not the museum; what would be needed for children.
5. **Live demo (15 s hand-over)**.

Answer questions with numbers from `out/` only.

## If the live demo fails

| Problem | Fallback |
| --- | --- |
| Card reader will not connect | Phone → 조원용 → start the exhibit without the card |
| Motion is not recognised | Phone → 조원용 → 비상 통과 (and say so) |
| Phone or network down | `/phone/?sim=1` and `/screen/?station=all` in two tabs on one laptop |
| Nothing works | Play `demo_video.mp4` |
