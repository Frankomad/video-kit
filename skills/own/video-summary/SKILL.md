---
name: video-summary
description: Summarise a video someone recorded (feature demo, meeting, walkthrough, bug report, talk) from both what was SAID and what was SHOWN on screen; also turn it into documentation steps, release notes or a ticket. Use when the user gives a video file or link and asks what is in it, for a summary, notes, action items, docs or a transcript.
---

# Video summary

Uses the `vk` CLI from video-kit (`vk` on PATH, or `<repo>/.venv/bin/vk`).

1. Make the brief (local; nothing is uploaded):
   `vk brief <video-or-url> -o <dir> [--lang en|de|hr|...] [--prompt "product names, people"]`
   It writes `<dir>/brief.md` (one timeline: `SAID:` transcript lines and `FRAME` key frames),
   `<dir>/transcript.{json,txt,srt}` and `<dir>/frames/*.jpg` (one per visual change, plus regular samples).
   Tune frames with `--threshold` (raise to 0.02 for camera footage, lower to 0.002 for subtle UI changes),
   `--every N` and `--max N`.
2. Read `brief.md`, then Read EVERY frame it lists. Do not summarise from the transcript alone: names,
   values, error messages and UI labels are often only on screen.
3. Write the summary in the language the user writes in (or the one they ask for):
   TL;DR; what was shown with [mm:ss]; what was said with [mm:ss]; decisions, action items and owners;
   open questions; and, for a feature demo or procedure, numbered steps for documentation with the
   [mm:ss] and frame file of each step. Never invent; mark doubtful words with (?); say when speech and
   picture disagree.
4. Save it as `<dir>/summary.md` unless the user wants it only in chat.

Headless alternative (no conversation): `vk summarize <video> -o <dir> [--docs] [--focus "..."]`
runs the same steps through `claude -p`.

Privacy: steps 2 and 3 send the transcript and frames to the model. Ask before doing that with
recordings of customers or confidential material if the user has not said it is fine.
