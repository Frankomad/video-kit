"""Voice-over with ElevenLabs: long text in, one audio file plus word timings out.

Long texts are split at paragraphs (and sentences) into requests of at most CHUNK_CHARS,
voiced through /with-timestamps, joined with ffmpeg and optionally sped up with one atempo
pass; word times are shifted and rescaled to match. Needs ELEVENLABS_API_KEY (never printed).
"""
from __future__ import annotations

import base64
import json
import re
import sys
import tempfile
from pathlib import Path

from . import util
from .util import VkError
from .words import segments_from_words, transcript_doc

API = "https://api.elevenlabs.io"
CHUNK_CHARS = 1800      # long requests (5,000 characters) tended to time out; short ones return in seconds
DEFAULT_MODEL = "eleven_v3"


def _headers() -> dict:
    return {"xi-api-key": util.secret("ELEVENLABS_API_KEY", "Put it in .env (see .env.example).")}


def voices() -> list[dict]:
    import httpx
    r = httpx.get(f"{API}/v1/voices", headers=_headers(), timeout=30)
    if r.status_code >= 400:
        raise VkError(f"ElevenLabs {r.status_code}: {r.text[:300]}")
    return [{"voice_id": v["voice_id"], "name": v["name"], "category": v.get("category", ""),
             "labels": v.get("labels") or {}} for v in r.json().get("voices", [])]


def narration_text(script: str) -> str:
    """What gets voiced: the text minus Markdown headings, HTML comments, [[cues]] and emphasis marks.

    ElevenLabs v3 audio tags such as [pause] or [excited] are kept on purpose."""
    s = re.sub(r"<!--.*?-->", "", script, flags=re.S)
    s = re.sub(r"\[\[.*?\]\]", "", s)
    s = "\n".join(ln for ln in s.splitlines() if not ln.lstrip().startswith("#"))
    s = re.sub(r"[*_`]", "", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def chunk(text: str, limit: int = CHUNK_CHARS) -> list[str]:
    parts, cur = [], ""
    for para in text.split("\n\n"):
        para = para.strip()
        if not para:
            continue
        while len(para) > limit:
            cut = max(para.rfind(". ", 0, limit), para.rfind("? ", 0, limit), para.rfind("! ", 0, limit))
            cut = cut + 1 if cut > 0 else limit
            parts.append(para[:cut].strip())
            para = para[cut:].strip()
        if cur and len(cur) + len(para) + 2 > limit:
            parts.append(cur)
            cur = para
        else:
            cur = f"{cur}\n\n{para}" if cur else para
    if cur:
        parts.append(cur)
    return parts


def _words(alignment: dict, offset: float) -> list[dict]:
    chars = alignment.get("characters") or []
    starts = alignment.get("character_start_times_seconds") or []
    ends = alignment.get("character_end_times_seconds") or []
    words, cur, ws, we = [], "", None, None
    for ch, s, e in zip(chars, starts, ends):
        if ch.isspace():
            if cur:
                words.append({"text": cur, "start": round(ws + offset, 3), "end": round(we + offset, 3)})
            cur, ws = "", None
            continue
        if ws is None:
            ws = s
        cur += ch
        we = e
    if cur:
        words.append({"text": cur, "start": round(ws + offset, 3), "end": round(we + offset, 3)})
    # drop v3 audio tags such as [pause] from the caption stream
    return [w for w in words if not re.fullmatch(r"\[[^\]]*\]?|[^\[]*\]", w["text"])]


def synthesize(text: str, out_dir: Path, name: str, *, voice_id: str, model_id: str = DEFAULT_MODEL,
               speed: float = 1.0, language: str | None = None, stability: float | None = None) -> dict:
    import httpx
    text = narration_text(text)
    if not text:
        raise VkError("the text is empty")
    parts = chunk(text)
    out_dir.mkdir(parents=True, exist_ok=True)
    words: list[dict] = []
    offset = 0.0
    with tempfile.TemporaryDirectory(prefix="vk-") as tmp, httpx.Client(timeout=180) as c:
        files = []
        for i, part in enumerate(parts):
            print(f"vk: voicing part {i + 1}/{len(parts)} ({len(part)} characters)", file=sys.stderr)
            body: dict = {"text": part, "model_id": model_id}
            if language:
                body["language_code"] = language
            if stability is not None:
                body["voice_settings"] = {"stability": stability}
            r = None
            for attempt in range(2):                       # one retry: a request occasionally stalls
                try:
                    r = c.post(f"{API}/v1/text-to-speech/{voice_id}/with-timestamps",
                               params={"output_format": "mp3_44100_128"}, headers=_headers(), json=body)
                    break
                except httpx.TimeoutException:
                    if attempt:
                        raise VkError(f"ElevenLabs timed out twice on part {i + 1}")
            if r.status_code >= 400:
                raise VkError(f"ElevenLabs {r.status_code}: {r.text[:300]}")
            data = r.json()
            f = Path(tmp) / f"part{i:03d}.mp3"
            f.write_bytes(base64.b64decode(data["audio_base64"]))
            files.append(f)
            words += _words(data.get("alignment") or data.get("normalized_alignment") or {}, offset)
            offset += util.duration(f)
        listfile = Path(tmp) / "list.txt"
        listfile.write_text("".join(f"file '{f}'\n" for f in files))
        joined = Path(tmp) / "joined.mp3"
        util.run(["ffmpeg", "-nostdin", "-y", "-v", "error", "-f", "concat", "-safe", "0", "-i", str(listfile),
                  "-c:a", "libmp3lame", "-b:a", "192k", str(joined)])
        out = out_dir / f"{name}.mp3"
        if abs(speed - 1.0) > 0.001:
            util.run(["ffmpeg", "-nostdin", "-y", "-v", "error", "-i", str(joined), "-filter:a", f"atempo={speed}",
                      "-c:a", "libmp3lame", "-b:a", "192k", str(out)])
            words = [{**w, "start": round(w["start"] / speed, 3), "end": round(w["end"] / speed, 3)} for w in words]
        else:
            joined.replace(out)
    dur = util.duration(out)
    doc = transcript_doc(segments_from_words(words), language=language, engine="elevenlabs-tts", model=model_id,
                         duration=dur)
    (out_dir / f"{name}.words.json").write_text(json.dumps(
        [{"text": w["text"], "startMs": round(w["start"] * 1000), "endMs": round(w["end"] * 1000)} for w in words],
        ensure_ascii=False))
    return {"audio": out, "doc": doc, "characters": len(text), "parts": len(parts), "duration": dur}
