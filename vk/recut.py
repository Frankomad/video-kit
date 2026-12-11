"""Re-cut a long recording (meeting, screen share, talk, interview) into a tight edited video.

    vk transcribe rec.mp4 -o work --name transcript     word timestamps
    vk silences rec.mp4 work                             work/silences.txt
    (write work/edl.json: the ranges to keep, chapter titles; see examples/edl.example.json)
    vk recut build work rec.mp4                          one clean segment per range -> work/seg/, plan.json
    vk recut assemble work final.mp4 --title "..."       title card + segments + end card, xfades, loudness

In and out points snap to the pauses around the first and last kept word (up to 0.45 s of air),
segments are lossless-ish intermediates (x264 CRF 15 + PCM) so the final encode is the only lossy
step, joins get 30 ms audio fades so they never click, and the result is normalised to -16 LUFS.
"""
from __future__ import annotations

import json
import os
from pathlib import Path

from . import util
from .words import load_words

XF = 0.5  # crossfade between body segments
DEFAULT_CROP = "scale=1920:1080:flags=lanczos,setsar=1,fps=30"


def _esc(t: str) -> str:
    return t.replace("\\", "\\\\").replace(":", "\\:").replace("'", "’").replace(",", "\\,").replace("%", "\\%")


def _silences(path: Path) -> list[tuple[float, float]]:
    sil, cur = [], None
    for line in path.read_text().splitlines():
        if not line.strip():
            continue
        k, v = line.split()
        if k == "S":
            cur = float(v)
        elif cur is not None:
            sil.append((cur, float(v)))
            cur = None
    return sil


class Cutter:
    def __init__(self, words: list[dict], sil: list[tuple[float, float]]):
        if not words:
            raise util.VkError("the transcript has no word timestamps")
        self.words, self.sil = words, sil

    def _idx(self, t: float, key: str) -> int:
        return min(range(len(self.words)), key=lambda i: abs(self.words[i][key] - t))

    def cut_in(self, t: float) -> float:
        """Start just before speech onset: end of the last silence before the first word."""
        W = self.words
        i = self._idx(t, "start")
        prev_end = W[i - 1]["end"] if i else 0
        w = W[i]
        c = [s for s in self.sil if prev_end - 0.2 <= s[1] <= w["end"]]
        if c:
            s0, s1 = c[-1]
            onset, quiet_from = s1, max(s0, prev_end)
        else:
            onset, quiet_from = w["start"], prev_end
        return onset - max(0.0, min(0.45, onset - quiet_from - 0.05))

    def cut_out(self, t: float) -> float:
        """End just after the last word: start of the first silence after it, plus a little air."""
        W = self.words
        i = self._idx(t, "end")
        w = W[i]
        nxt = W[i + 1]["start"] if i + 1 < len(W) else w["end"] + 2
        c = [s for s in self.sil if w["start"] <= s[0] <= nxt + 0.2]
        if c:
            s0, s1 = c[0]
            end, quiet_to = s0, min(s1, nxt)
        else:
            end, quiet_to = w["end"], nxt
        return end + max(0.0, min(0.45, quiet_to - end - 0.05))


def _lower_third(font: str, title: str, at: float, accent: str) -> str:
    a = f"if(lt(t-{at:.2f},0.6),(t-{at:.2f})/0.6,if(lt(t-{at:.2f},4.4),1,(5-(t-{at:.2f}))/0.6))"
    en = f"between(t,{at:.2f},{at + 5:.2f})"
    return (f"drawbox=x=60:y=ih-170:w=14:h=74:color={accent}@1:t=fill:enable='{en}',"
            f"drawtext=fontfile='{font}':text='{_esc(title)}':fontsize=44:fontcolor=white:"
            f"x=96:y=h-150:box=1:boxcolor=0x0F1B2D@0.85:boxborderw=18:alpha='{a}':enable='{en}'")


def build(work: Path, source: str, *, edl_path: Path | None = None, transcript: Path | None = None,
          force: bool = False) -> list[dict]:
    seg_dir = work / "seg"
    seg_dir.mkdir(parents=True, exist_ok=True)
    edl = json.loads((edl_path or work / "edl.json").read_text())
    crop = edl.get("crop", DEFAULT_CROP)
    pre_roll = float(edl.get("first_pre_roll", 0.3))
    accent = edl.get("accent", "0x2F80ED")
    font = util.default_font()
    cutter = Cutter(load_words(transcript or work / "transcript.json"), _silences(work / "silences.txt"))
    src = os.path.expanduser(source)
    plan = []
    for n, seg in enumerate(edl["segments"]):
        a, b = float(seg["start"]), float(seg["end"])
        i0, o0 = cutter.cut_in(a), cutter.cut_out(b)
        if n == 0:
            i0 = max(0.0, a - pre_roll)
        if seg.get("cut_in") is not None:
            i0 = float(seg["cut_in"])
        if seg.get("cut_out") is not None:
            o0 = float(seg["cut_out"])
        dur = o0 - i0
        if dur <= 0:
            raise util.VkError(f"segment {n}: out point {o0:.2f} is not after in point {i0:.2f}")
        vf, overlays = crop, []
        if seg.get("chapter"):
            overlays.append(_lower_third(font, seg["chapter"], 0.6 if n else 1.0, accent))
        if seg.get("mid_chapter"):
            mid = seg["mid_chapter"]
            overlays.append(_lower_third(font, mid["title"], max(0.3, float(mid["at"]) - i0), accent))
        if overlays:
            vf += "," + ",".join(overlays)
        f = seg_dir / f"s{n:02d}.mov"
        vov = seg.get("video_from")
        plan.append({"n": n, "in": round(i0, 3), "out": round(o0, 3), "dur": round(dur, 3), "file": str(f),
                     "video_from": vov})
        if f.exists() and not force:
            continue
        vstart = float(vov) if vov is not None else i0
        util.run(["ffmpeg", "-nostdin", "-v", "error", "-y",
                  "-ss", f"{vstart:.3f}", "-t", f"{dur:.3f}", "-i", src,
                  "-ss", f"{i0:.3f}", "-t", f"{dur:.3f}", "-i", src,
                  "-map", "0:v", "-map", "1:a", "-vf", vf, "-af", "aresample=48000,highpass=f=70",
                  "-c:v", "libx264", "-crf", "15", "-preset", "fast", "-pix_fmt", "yuv420p",
                  "-c:a", "pcm_s16le", str(f)])
        print(f"segment {n}: {i0:.2f}-{o0:.2f}", flush=True)
    (work / "plan.json").write_text(json.dumps(plan, indent=1))
    print(f"body length {sum(p['dur'] for p in plan) - XF * max(0, len(plan) - 1):.1f} s")
    return plan


def _card(font: str, path: Path, dur: float, lines: list[tuple[str, int, int, str]], accent: str,
          bg: str, size: str) -> None:
    dt = [f"drawtext=fontfile='{font}':text='{_esc(t)}':fontsize={s}:fontcolor={c}:x=(w-text_w)/2:y={y}"
          for t, s, y, c in lines if t]
    vf = ",".join([f"drawbox=x=(iw-120)/2:y=600:w=120:h=6:color={accent}:t=fill"] + dt)
    util.run(["ffmpeg", "-nostdin", "-v", "error", "-y",
              "-f", "lavfi", "-i", f"color=c={bg}:s={size}:r=30:d={dur}",
              "-f", "lavfi", "-i", "anullsrc=r=48000:cl=stereo", "-t", str(dur),
              "-vf", vf, "-c:v", "libx264", "-crf", "15", "-preset", "fast", "-pix_fmt", "yuv420p",
              "-c:a", "pcm_s16le", "-shortest", str(path)])


def assemble(work: Path, output: Path, *, title: str | None, subtitle: str = "", byline: str = "",
             end_text: str = "Thank you", accent: str = "0x2F80ED", bg: str = "0x0F1B2D",
             lufs: float = -16.0) -> float:
    plan = json.loads((work / "plan.json").read_text())
    font = util.default_font()
    files = [Path(p["file"]) for p in plan]
    if title:
        t, e = work / "seg" / "title.mov", work / "seg" / "end.mov"
        _card(font, t, 6, [(title, 110, 440, "white"), (subtitle, 48, 650, "0xC9D6EA"),
                           (byline, 36, 740, "0x8FA3BF")], accent, bg, "1920x1080")
        _card(font, e, 5, [(title, 110, 440, "white"), (end_text, 48, 650, "0xC9D6EA")], accent, bg, "1920x1080")
        files = [t] + files + [e]
    durs = [util.duration(f, "v:0") for f in files]
    n = len(files)
    trans = [("fadeblack", 1.0) if title and (j == 0 or j == n - 2) else ("fade", XF) for j in range(n - 1)]
    inputs = [x for f in files for x in ("-i", str(f))]
    fc = [f"[{j}:a]aresample=48000,aformat=sample_fmts=fltp:channel_layouts=stereo,apad,atrim=0:{d:.6f},"
          f"asetpts=PTS-STARTPTS,afade=t=in:d=0.03,afade=t=out:st={d - 0.03:.6f}:d=0.03[ain{j}]"
          for j, d in enumerate(durs)]
    vprev, aprev, acc = "0:v", "ain0", durs[0]
    for j in range(1, n):
        kind, d = trans[j - 1]
        fc.append(f"[{vprev}][{j}:v]xfade=transition={kind}:duration={d}:offset={acc - d:.3f}[v{j}]")
        fc.append(f"[{aprev}][ain{j}]acrossfade=d={d}:c1=qsin:c2=nofade[a{j}]")
        vprev, aprev, acc = f"v{j}", f"a{j}", acc + durs[j] - d
    fc.append(f"[{aprev}]loudnorm=I={lufs}:TP=-1.5:LRA=11,aresample=48000[aout]")
    (work / "filter.txt").write_text(";\n".join(fc))
    print(f"expected length {acc:.1f} s")
    util.run(["ffmpeg", "-nostdin", "-v", "error", "-stats", "-y"] + inputs + [
        "-filter_complex_script", str(work / "filter.txt"), "-map", f"[{vprev}]", "-map", "[aout]",
        "-c:v", "libx264", "-crf", "18", "-preset", "medium", "-pix_fmt", "yuv420p",
        "-c:a", "aac", "-b:a", "192k", "-movflags", "+faststart", str(output)])
    (work / "assembly.json").write_text(json.dumps({"files": [str(f) for f in files], "durs": durs, "trans": trans},
                                                   indent=1))
    return acc
