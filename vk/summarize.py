"""Summarise a video: what was said (transcript) and what was shown (key frames).

    vk brief VIDEO -o DIR       local only: DIR/transcript.*, DIR/frames/*.jpg, DIR/brief.md (one timeline)
    vk summarize VIDEO -o DIR   the brief, then Claude reads it and the frames -> DIR/summary.md

The brief is made on this machine. `vk summarize` then sends the transcript and the frames to
Claude through the Claude Code CLI (`claude -p`, your own login), so only use it for videos you may
share with that service. Without the CLI, open the brief in Claude Code (skill: video-summary) or
any chat that takes images.
"""
from __future__ import annotations

import json
import subprocess
import sys
from pathlib import Path

from . import util
from .frames import extract, stamp
from .util import VkError

PROMPT = """You are summarising a video for colleagues who did not watch it.
In this folder: brief.md (a timeline that merges the transcript with the key frames) and frames/*.jpg.
Read brief.md, then look at EVERY frame it lists (use the Read tool on each image). Then write the summary.

Write in {lang}. Markdown, no preamble, start directly with the first heading. Sections:
1. TL;DR: 3 to 5 sentences: what the video is, the main point, the outcome.
2. What was shown: the screens, slides, UI, diagrams or scenes in order, each with its [mm:ss]; name
   concrete things you can read (feature names, buttons, values, error messages, URLs, code).
3. What was said: the key points and arguments, with [mm:ss].
4. Decisions, action items and owners, if any (who does what, by when). Write "none" if there are none.
5. Open questions or problems that came up.
{extra}
Rules: only what is in the transcript or visible in the frames; never invent names, numbers or
features. If speech and picture disagree, say so. Mark anything uncertain (for example a word the
transcript may have misheard) with "(?)". {focus}"""

DOC_SECTION = """6. How-to for documentation: if the video demonstrates a feature or a procedure, the steps as a
   numbered list a reader can follow, each with the [mm:ss] and the frame file that shows it."""


def has_audio(src: str) -> bool:
    out = util.run(["ffprobe", "-v", "error", "-select_streams", "a", "-show_entries", "stream=index",
                    "-of", "csv=p=0", src], capture=True).stdout
    return bool(out.strip())


def brief(src: str, out: Path, *, engine: str, model: str | None, language: str | None, prompt: str | None,
          every: float | None, max_frames: int, threshold: float) -> Path:
    from . import transcribe as T
    from .words import write_outputs
    out.mkdir(parents=True, exist_ok=True)
    doc = None
    if has_audio(src):
        tj = out / "transcript.json"
        if tj.exists():
            doc = json.loads(tj.read_text())
            print("vk: reusing transcript.json", file=sys.stderr)
        else:
            doc = T.transcribe(src, engine=engine, model=model, language=language, prompt=prompt)
            write_outputs(doc, out, "transcript", ["json", "txt", "srt"])
    else:
        print("vk: no audio track, frames only", file=sys.stderr)
    print("vk: picking key frames", file=sys.stderr)
    frames = extract(src, out / "frames", every=every, max_frames=max_frames, threshold=threshold)
    dur = util.duration(src)
    events = [(f["t"], 0, f"FRAME frames/{f['file']}") for f in frames]
    if doc:
        events += [(s["start"], 1, f"SAID: {s['text']}") for s in doc["segments"]]
    lines = [f"# Video brief: {Path(src).name}", "",
             f"- Duration: {stamp(dur)}",
             f"- Spoken language: {doc['language'] if doc else 'no audio'}",
             f"- Key frames: {len(frames)} (at every visual change, plus regular samples)",
             "", "## Timeline", ""]
    lines += [f"[{stamp(t)}] {text}" for t, _, text in sorted(events)]
    p = out / "brief.md"
    p.write_text("\n".join(lines) + "\n")
    return p


def summarize(out: Path, *, lang: str | None, focus: str | None, docs: bool, claude_model: str | None) -> Path:
    if not lang:
        tj = out / "transcript.json"
        spoken = json.loads(tj.read_text()).get("language") if tj.exists() else None
        lang = (f"the language spoken in the video (language code: {spoken})" if spoken
                else "the language of the text visible in the frames")
    if not util.have("claude"):
        raise VkError("the Claude Code CLI (claude) is not installed or not logged in. The brief is ready in "
                      f"{out}: open it in Claude Code (\"summarise this video brief\") or any chat that takes images.")
    prompt = PROMPT.format(lang=lang, extra=DOC_SECTION if docs else "",
                           focus=f"\nFocus especially on: {focus}" if focus else "")
    cmd = [util.tool("claude"), "-p", prompt, "--allowedTools", "Read", "--output-format", "text"]
    if claude_model:
        cmd += ["--model", claude_model]
    print("vk: Claude is reading the brief and the frames", file=sys.stderr)
    r = subprocess.run(cmd, cwd=out, capture_output=True, text=True)
    if r.returncode != 0 or not r.stdout.strip():
        raise VkError(f"claude failed (exit {r.returncode}): {(r.stderr or r.stdout).strip()[-500:]}")
    p = out / "summary.md"
    p.write_text(r.stdout.strip() + "\n")
    return p
