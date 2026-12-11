"""Check which tools are installed and whether ffmpeg has the filters the kit needs."""
from __future__ import annotations

import importlib.util
import os
import subprocess

from . import util

NEEDED_FILTERS = ["drawtext", "subtitles", "loudnorm", "xfade", "acrossfade", "silencedetect", "atempo"]


def _version(cmd: list[str]) -> str:
    try:
        r = subprocess.run(cmd, capture_output=True, text=True, timeout=20)
        out = (r.stdout or r.stderr).strip().splitlines()
        return out[0][:80] if out else "?"
    except Exception as e:  # noqa: BLE001
        return f"error: {e}"


def report() -> int:
    util.load_env()
    problems = 0
    rows = []

    def row(name, ok, info, need="required"):
        nonlocal problems
        if not ok and need == "required":
            problems += 1
        rows.append((("ok " if ok else ("-- " if need != "required" else "XX ")), name, info, need))

    for name, args, need in [
        ("ffmpeg", ["-version"], "required"),
        ("ffprobe", ["-version"], "required"),
        ("yt-dlp", ["--version"], "vk fetch, URLs in vk transcribe"),
        ("uv", ["--version"], "runs the Whisper engines without setup"),
        ("node", ["--version"], "HyperFrames (Node 22+) and Remotion"),
        ("npx", ["--version"], "HyperFrames and Remotion"),
        ("blender", ["--version"], "optional 3D renders"),
    ]:
        if util.have(name):
            row(name, True, _version([util.tool(name)] + args), need)
        else:
            row(name, False, "not found", need)

    if util.have("ffmpeg"):
        out = subprocess.run([util.tool("ffmpeg"), "-hide_banner", "-filters"], capture_output=True, text=True).stdout
        present = {ln.split()[1] for ln in out.splitlines() if len(ln.split()) > 2 and ln.startswith(" ")}
        missing = [f for f in NEEDED_FILTERS if f not in present]
        row("ffmpeg filters", not missing,
            "all present" if not missing else "missing " + ", ".join(missing) + " (install ffmpeg@7, see README)")
        row("ffmpeg used", True, util.tool("ffmpeg"), "info")

    for eng, mod in (("mlx-whisper", "mlx_whisper"), ("faster-whisper", "faster_whisper")):
        ok = importlib.util.find_spec(mod) is not None
        row(eng, ok, "installed" if ok else ("via uv on first use" if util.have("uv") else "not installed"),
            "transcription engine")
    try:
        row("title font", True, util.default_font(), "info")
    except util.VkError as e:
        row("title font", False, str(e))
    for key, use in (("ELEVENLABS_API_KEY", "vk voice, --engine scribe"),):
        row(key, bool(os.environ.get(key)), "set" if os.environ.get(key) else "not set", use)

    w = max(len(r[1]) for r in rows)
    for mark, name, info, need in rows:
        print(f"{mark} {name:<{w}}  {info}" + (f"   [{need}]" if need not in ("required", "info") else ""))
    print("\nall required tools present" if not problems else f"\n{problems} required item(s) missing")
    return 1 if problems else 0
