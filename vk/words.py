"""Word timings: one format for every engine, and captions (SRT, VTT) built from it.

The kit's transcript format (``<name>.json``)::

    {"language": "en", "engine": "mlx", "model": "...", "duration": 12.3,
     "segments": [{"start": 0.0, "end": 2.1, "text": "Hello there.",
                   "words": [{"text": "Hello", "start": 0.0, "end": 0.4}, ...]}],
     "words": [{"text": "Hello", "start": 0.0, "end": 0.4}, ...]}

Times are seconds. ``load_words`` also reads raw Whisper output, ElevenLabs Scribe output and
millisecond word lists (``[{"text", "startMs", "endMs"}]``).
"""
from __future__ import annotations

import json
import re
from dataclasses import dataclass
from pathlib import Path

SENTENCE_END = re.compile(r"[.!?…]['\"”’)\]]*$")
CLAUSE_END = re.compile(r"[,;:–—]['\"”’)\]]*$")


def norm_word(w: dict) -> dict | None:
    text = (w.get("text") if "text" in w else w.get("word", "")) or ""
    text = text.strip()
    if not text:
        return None
    if "startMs" in w:
        s, e = w["startMs"] / 1000, w["endMs"] / 1000
    else:
        s, e = w.get("start"), w.get("end")
    if s is None or e is None:
        return None
    return {"text": text, "start": round(float(s), 3), "end": round(max(float(e), float(s)), 3)}


def load_words(path: str | Path) -> list[dict]:
    d = json.loads(Path(path).read_text())
    raw: list[dict]
    if isinstance(d, list):
        raw = d
    elif isinstance(d.get("words"), list):
        raw = [w for w in d["words"] if w.get("type", "word") == "word"]
    elif isinstance(d.get("segments"), list):
        raw = [w for s in d["segments"] for w in (s.get("words") or [])]
    else:
        raise ValueError(f"{path}: no words found")
    return [w for w in (norm_word(x) for x in raw) if w]


def segments_from_words(words: list[dict], gap: float = 1.0) -> list[dict]:
    """Group words into sentence-like segments (for engines that only return words)."""
    segs: list[dict] = []
    cur: list[dict] = []
    for i, w in enumerate(words):
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        if nxt is None or SENTENCE_END.search(w["text"]) or nxt["start"] - w["end"] > gap:
            segs.append({"start": cur[0]["start"], "end": cur[-1]["end"],
                         "text": " ".join(x["text"] for x in cur), "words": cur})
            cur = []
    return segs


def transcript_doc(segments: list[dict], *, language: str | None, engine: str, model: str,
                   duration: float | None) -> dict:
    segs = []
    for s in segments:
        ws = [w for w in (norm_word(x) for x in (s.get("words") or [])) if w]
        text = (s.get("text") or " ".join(w["text"] for w in ws)).strip()
        if not text:
            continue
        start = ws[0]["start"] if ws else round(float(s["start"]), 3)
        end = ws[-1]["end"] if ws else round(float(s["end"]), 3)
        segs.append({"start": start, "end": end, "text": text, "words": ws})
    return {"language": language, "engine": engine, "model": model,
            "duration": round(duration, 3) if duration else None,
            "segments": segs, "words": [w for s in segs for w in s["words"]]}


# ----------------------------------------------------------------------------- captions

@dataclass
class CueRules:
    max_chars: int = 42        # per line (Netflix/BBC style guides use 37 to 42)
    max_lines: int = 2
    max_dur: float = 6.0       # seconds on screen at most
    min_dur: float = 0.8       # stretch short cues (never into the next one)
    pause: float = 0.6         # a silence this long starts a new cue


def _fits(text: str, r: CueRules) -> bool:
    return len(_wrap(text, r.max_chars)) <= r.max_lines and all(len(x) <= r.max_chars for x in _wrap(text, r.max_chars))


def _wrap(text: str, width: int) -> list[str]:
    """Greedy wrap, then balance two lines so the top one is not much longer."""
    words, lines, cur = text.split(), [], ""
    for w in words:
        if cur and len(cur) + 1 + len(w) > width:
            lines.append(cur)
            cur = w
        else:
            cur = f"{cur} {w}" if cur else w
    if cur:
        lines.append(cur)
    if len(lines) == 2:
        best = lines
        for i in range(1, len(words)):
            a, b = " ".join(words[:i]), " ".join(words[i:])
            if len(a) <= width and len(b) <= width and abs(len(a) - len(b)) < abs(len(best[0]) - len(best[1])):
                best = [a, b]
        lines = best
    return lines


def _cue(ws: list[dict], r: CueRules) -> dict:
    return {"start": ws[0]["start"], "end": ws[-1]["end"],
            "lines": _wrap(" ".join(w["text"] for w in ws), r.max_chars), "words": ws}


def _fix_orphans(out: list[dict], r: CueRules) -> None:
    """A lone word that ends a sentence borrows words from the cue before it (same sentence, no pause)."""
    for i in range(1, len(out)):
        prev, c = out[i - 1], out[i]
        if (len(c["words"]) == 1 and len(prev["words"]) >= 3 and not SENTENCE_END.search(prev["words"][-1]["text"])
                and c["start"] - prev["end"] <= r.pause):
            for k in (2, 1):
                moved = prev["words"][-k:] + c["words"]
                if _fits(" ".join(w["text"] for w in moved), r) and moved[-1]["end"] - moved[0]["start"] <= r.max_dur:
                    out[i - 1], out[i] = _cue(prev["words"][:-k], r), _cue(moved, r)
                    break


def cues(words: list[dict], rules: CueRules | None = None) -> list[dict]:
    """Split words into caption cues: [{"start", "end", "lines": [...]}]."""
    r = rules or CueRules()
    out: list[dict] = []
    cur: list[dict] = []

    def flush():
        if cur:
            out.append(_cue(list(cur), r))
            cur.clear()

    for i, w in enumerate(words):
        if cur:
            text = " ".join(x["text"] for x in cur + [w])
            if (not _fits(text, r) or w["end"] - cur[0]["start"] > r.max_dur
                    or w["start"] - cur[-1]["end"] > r.pause):
                flush()
        cur.append(w)
        nxt = words[i + 1] if i + 1 < len(words) else None
        if SENTENCE_END.search(w["text"]):
            flush()
        elif nxt and CLAUSE_END.search(w["text"]) and cur and len(" ".join(x["text"] for x in cur)) > r.max_chars * 0.6:
            flush()
    flush()
    _fix_orphans(out, r)
    # minimum duration, never overlapping the next cue
    for i, c in enumerate(out):
        limit = out[i + 1]["start"] - 0.05 if i + 1 < len(out) else c["end"] + r.min_dur
        if c["end"] - c["start"] < r.min_dur:
            c["end"] = max(c["end"], min(c["start"] + r.min_dur, limit))
        del c["words"]
    return out


def _ts(t: float, sep: str) -> str:
    ms = max(0, round(t * 1000))
    h, ms = divmod(ms, 3_600_000)
    m, ms = divmod(ms, 60_000)
    s, ms = divmod(ms, 1000)
    return f"{h:02d}:{m:02d}:{s:02d}{sep}{ms:03d}"


def to_srt(cs: list[dict]) -> str:
    return "".join(f"{i}\n{_ts(c['start'], ',')} --> {_ts(c['end'], ',')}\n" + "\n".join(c["lines"]) + "\n\n"
                   for i, c in enumerate(cs, 1))


def to_vtt(cs: list[dict]) -> str:
    return "WEBVTT\n\n" + "".join(f"{_ts(c['start'], '.')} --> {_ts(c['end'], '.')}\n" + "\n".join(c["lines"]) + "\n\n"
                                  for c in cs)


def to_txt(doc: dict, timestamps: bool = True) -> str:
    if not timestamps:
        return "\n".join(s["text"] for s in doc["segments"]) + "\n"
    return "".join(f"[{_ts(s['start'], '.')[:-4]} - {_ts(s['end'], '.')[:-4]}] {s['text']}\n" for s in doc["segments"])


def write_outputs(doc: dict, out_dir: Path, name: str, formats: list[str], rules: CueRules | None = None) -> list[Path]:
    out_dir.mkdir(parents=True, exist_ok=True)
    written = []
    cs = cues(doc["words"], rules) if doc["words"] else [
        {"start": s["start"], "end": s["end"], "lines": _wrap(s["text"], (rules or CueRules()).max_chars)} for s in doc["segments"]]
    for f in formats:
        p = out_dir / f"{name}.{f}"
        if f == "json":
            p.write_text(json.dumps(doc, ensure_ascii=False, indent=1))
        elif f == "srt":
            p.write_text(to_srt(cs))
        elif f == "vtt":
            p.write_text(to_vtt(cs))
        elif f == "txt":
            p.write_text(to_txt(doc))
        else:
            raise ValueError(f"unknown format {f}")
        written.append(p)
    return written
