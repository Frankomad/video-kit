"""ffmpeg and yt-dlp building blocks: download, extract audio, loudness, silences, burn-in subtitles."""
from __future__ import annotations

import shutil
import sys
import tempfile
from pathlib import Path

from . import util
from .util import VkError


def fetch(url: str, out_dir: Path, *, audio_only: bool = False, subs: bool = False,
          max_height: int | None = None) -> Path:
    """Download a video (or only its audio) with yt-dlp. Use it only for media you may download."""
    out_dir.mkdir(parents=True, exist_ok=True)
    tmpl = str(out_dir / "%(title).80B [%(id)s].%(ext)s")
    cmd = ["yt-dlp", "--no-playlist", "--restrict-filenames", "-o", tmpl, "--print", "after_move:filepath"]
    if audio_only:
        cmd += ["-x", "--audio-format", "m4a"]
    else:
        fmt = f"bv*[height<={max_height}]+ba/b[height<={max_height}]" if max_height else "bv*+ba/b"
        cmd += ["-f", fmt, "--merge-output-format", "mp4"]
    if subs:
        cmd += ["--write-subs", "--write-auto-subs", "--sub-langs", "all,-live_chat", "--convert-subs", "srt"]
    r = util.run(cmd + [url], capture=True)
    paths = [ln for ln in r.stdout.splitlines() if ln.strip()]
    if not paths:
        raise VkError("yt-dlp did not report a file")
    return Path(paths[-1])


def extract_audio(src: str, out: Path, *, fmt: str | None = None) -> Path:
    fmt = fmt or out.suffix.lstrip(".") or "wav"
    codec = {"wav": ["-c:a", "pcm_s16le"], "mp3": ["-c:a", "libmp3lame", "-b:a", "192k"],
             "m4a": ["-c:a", "aac", "-b:a", "192k"], "flac": ["-c:a", "flac"]}.get(fmt)
    if codec is None:
        raise VkError(f"unsupported audio format {fmt} (wav, mp3, m4a, flac)")
    util.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src, "-vn"] + codec + [str(out)])
    return out


def loudnorm(src: str, out: Path, *, lufs: float = -16.0, tp: float = -1.5, lra: float = 11.0) -> Path:
    """Two-pass EBU R128 loudness normalisation. Video is copied untouched.

    -16 LUFS suits most web platforms and podcasts, -14 is what YouTube and Spotify play at,
    -23 is broadcast (EBU R128)."""
    import json
    af = f"loudnorm=I={lufs}:TP={tp}:LRA={lra}"
    r = util.run(["ffmpeg", "-nostdin", "-hide_banner", "-i", src, "-vn", "-af", af + ":print_format=json",
                  "-f", "null", "-"], quiet=True)
    txt = r.stderr
    m = json.loads(txt[txt.rindex("{"):txt.rindex("}") + 1])
    af2 = (f"{af}:measured_I={m['input_i']}:measured_TP={m['input_tp']}:measured_LRA={m['input_lra']}"
           f":measured_thresh={m['input_thresh']}:offset={m['target_offset']}:linear=true,aresample=48000")
    is_video = bool(util.run(["ffprobe", "-v", "error", "-select_streams", "v", "-show_entries", "stream=index",
                              "-of", "csv=p=0", src], capture=True).stdout.strip())
    acodec = ["-c:a", "libmp3lame", "-b:a", "192k"] if out.suffix == ".mp3" else (
        ["-c:a", "pcm_s16le"] if out.suffix == ".wav" else ["-c:a", "aac", "-b:a", "192k"])
    cmd = ["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src, "-af", af2] + acodec
    if is_video and out.suffix in (".mp4", ".mov", ".mkv"):
        cmd += ["-c:v", "copy", "-movflags", "+faststart"]
    else:
        cmd += ["-vn"]
    util.run(cmd + [str(out)])
    print(f"vk: loudness {float(m['input_i']):.1f} -> {lufs} LUFS", file=sys.stderr)
    return out


def silences(src: str, out: Path, *, noise: str = "-35dB", min_dur: float = 0.25) -> list[tuple[float, float]]:
    """ffmpeg silencedetect. Writes "S <t>" / "E <t>" lines (the recut format) and returns (start, end) pairs."""
    r = util.run(["ffmpeg", "-nostdin", "-hide_banner", "-nostats", "-i", src, "-vn",
                  "-af", f"silencedetect=noise={noise}:d={min_dur}", "-f", "null", "-"], quiet=True)
    lines, pairs, cur = [], [], None
    for ln in r.stderr.splitlines():
        if "silence_start:" in ln:
            cur = float(ln.split("silence_start:")[1].split()[0])
            lines.append(f"S {cur}")
        elif "silence_end:" in ln:
            end = float(ln.split("silence_end:")[1].split()[0])
            lines.append(f"E {end}")
            if cur is not None:
                pairs.append((cur, end))
            cur = None
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text("\n".join(lines) + ("\n" if lines else ""))
    return pairs


STYLES = {
    # libass force_style values; sizes are relative to a 384x288 script canvas, so they scale with the video
    "clean": "FontName=Arial,FontSize=16,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=1.2,Shadow=0.6,MarginV=22",
    "box": "FontName=Arial,FontSize=15,PrimaryColour=&H00FFFFFF,OutlineColour=&H60000000,BackColour=&H60000000,BorderStyle=3,Outline=5,Shadow=0,MarginV=22",
    "bold": "FontName=Arial,Bold=1,FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=1,Outline=2.2,Shadow=0,MarginV=40",
}


def burn(video: str, subs: str, out: Path, *, style: str = "clean", force_style: str | None = None,
         crf: int = 18) -> Path:
    """Burn SRT/VTT/ASS subtitles into the picture (libass). Audio is copied."""
    if style not in STYLES:
        raise VkError(f"unknown style {style} ({', '.join(STYLES)})")
    video, out = str(Path(video).resolve()), out.resolve()
    ext = Path(subs).suffix.lower()
    with tempfile.TemporaryDirectory(prefix="vk-") as t:
        local = Path(t) / f"subs{ext}"          # a plain name avoids escaping the path inside the filter
        shutil.copyfile(subs, local)
        vf = f"subtitles={local.name}"
        if ext != ".ass":
            vf += f":force_style='{force_style or STYLES[style]}'"
        util.run(["ffmpeg", "-nostdin", "-v", "error", "-stats", "-y", "-i", video, "-vf", vf,
                  "-c:v", "libx264", "-crf", str(crf), "-preset", "medium", "-pix_fmt", "yuv420p",
                  "-c:a", "copy", "-movflags", "+faststart", str(out)], cwd=t)
    return out
