"""Key frames: one still per visual change (slide switch, new screen, dialog, cut), plus a frame at
regular intervals so long static stretches are covered too.

A change is measured against the last kept frame on a small grey 2 fps copy of the picture: the share
of pixels that changed clearly (by more than 24 of 255 grey levels). That catches what ffmpeg's scene
score misses in screen recordings (a new dialog or a line of text barely moves the score) while a
moving mouse pointer stays below the threshold. Frames closer than --min-gap seconds are merged
(keeping the later, settled one) and the total is capped at --max by an even spread.
"""
from __future__ import annotations

import json
from pathlib import Path

from . import util


W, H = 160, 90


def scene_times(src: str, threshold: float) -> list[float]:
    """Times (s) where the picture differs from the last kept frame in more than `threshold` of its pixels."""
    import subprocess
    try:
        import numpy as np
    except ImportError:
        np = None
    n = W * H
    cmd = [util.tool("ffmpeg"), "-nostdin", "-v", "error", "-i", src, "-an",
           "-vf", f"fps=2,scale={W}:{H},format=gray", "-f", "rawvideo", "-"]
    p = subprocess.Popen(cmd, stdout=subprocess.PIPE)
    times, kept, i = [], None, 0
    while True:
        buf = p.stdout.read(n)
        if len(buf) < n:
            break
        if kept is None:
            kept = buf
        else:
            if np is not None:
                a = np.frombuffer(buf, np.uint8).astype(np.int16)
                b = np.frombuffer(kept, np.uint8).astype(np.int16)
                changed = int((np.abs(a - b) > 24).sum())
            else:
                changed = sum(1 for x, y in zip(buf, kept) if abs(x - y) > 24)
            if changed / n > threshold:
                times.append(i / 2)
                kept = buf
        i += 1
    p.wait()
    return times


def pick(changes: list[float], dur: float, *, every: float, min_gap: float, max_frames: int) -> list[float]:
    times = sorted({round(min(0.5, dur / 2), 2)} | {round(t + 0.5, 2) for t in changes if t + 0.5 < dur})
    # fill long gaps with regular samples
    filled: list[float] = []
    edges = times + [dur]
    for a, b in zip(edges, edges[1:]):
        filled.append(a)
        t = a + every
        while t < b - min_gap:
            filled.append(round(t, 2))
            t += every
    # merge frames that are too close (keep the later one: the screen has settled)
    merged: list[float] = []
    for t in filled:
        if merged and t - merged[-1] < min_gap:
            merged[-1] = t
        else:
            merged.append(t)
    if len(merged) > max_frames:
        step = (len(merged) - 1) / (max_frames - 1)
        merged = [merged[round(i * step)] for i in range(max_frames)]
    return merged


def stamp(t: float) -> str:
    m, s = divmod(int(t), 60)
    h, m = divmod(m, 60)
    return f"{h:d}:{m:02d}:{s:02d}" if h else f"{m:02d}:{s:02d}"


def extract(src: str, out_dir: Path, *, threshold: float = 0.004, every: float | None = None, min_gap: float = 2.0,
            max_frames: int = 60, width: int = 1280) -> list[dict]:
    out_dir.mkdir(parents=True, exist_ok=True)
    dur = util.duration(src)
    if not every:                      # short videos get denser regular samples
        every = min(30.0, max(5.0, dur / 10))
    times = pick(scene_times(src, threshold), dur, every=every, min_gap=min_gap, max_frames=max_frames)
    frames = []
    for t in times:
        f = out_dir / f"frame_{stamp(t).replace(':', '-')}_{min(99, round((t % 1) * 100)):02d}.jpg"
        util.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-ss", f"{t:.2f}", "-i", src, "-frames:v", "1",
                  "-vf", f"scale='min({width},iw)':-2", "-q:v", "3", str(f)])
        frames.append({"t": t, "at": stamp(t), "file": f.name})
    (out_dir / "frames.json").write_text(json.dumps({"source": str(src), "duration": dur, "frames": frames}, indent=1))
    return frames
