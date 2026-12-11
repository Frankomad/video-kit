"""Speech to text with word timestamps.

Engines:
    mlx      mlx-whisper on Apple Silicon (default there). Local, free, fast.
    faster   faster-whisper (CTranslate2) on any machine. Local, free.
    scribe   ElevenLabs Scribe over the API (needs ELEVENLABS_API_KEY; paid, uploads the audio).

The local engines are Python packages. When one is not installed and ``uv`` is on PATH, the
command re-runs itself through ``uv run --with <package>`` so nothing has to be set up first.
Models are cached in ~/.cache/huggingface.
"""
from __future__ import annotations

import importlib.util
import os
import subprocess
import sys
import tempfile
from pathlib import Path

from . import util
from .util import VkError
from .words import segments_from_words, transcript_doc

DEFAULT_MODEL = {
    "mlx": "mlx-community/whisper-large-v3-turbo",
    "faster": "large-v3-turbo",
    "scribe": "scribe_v2",
}
PACKAGE = {"mlx": "mlx-whisper", "faster": "faster-whisper"}
MODULE = {"mlx": "mlx_whisper", "faster": "faster_whisper"}


def pick_engine(engine: str | None) -> str:
    if engine:
        return engine
    if util.is_apple_silicon():
        return "mlx"
    return "faster"


def ensure_engine(engine: str, argv: list[str]) -> None:
    """Re-exec through uv when the engine's package is missing. Does not return in that case."""
    if engine == "scribe" or importlib.util.find_spec(MODULE[engine]):
        return
    if os.environ.get("VK_IN_UV") or not util.have("uv"):
        raise VkError(f"{PACKAGE[engine]} is not installed. Install it with "
                      f"`uv pip install {PACKAGE[engine]}` (or `pip install {PACKAGE[engine]}`), or install uv.")
    print(f"vk: running with {PACKAGE[engine]} through uv (first run downloads it)", file=sys.stderr)
    env = {**os.environ, "VK_IN_UV": "1", "PYTHONPATH": str(util.REPO) + os.pathsep + os.environ.get("PYTHONPATH", "")}
    cmd = [util.tool("uv"), "run", "-q", "--no-project", "--python", "3.12", "--with", PACKAGE[engine],
           "--with", "httpx", "python", "-m", "vk"] + argv
    sys.exit(subprocess.call(cmd, env=env))


def audio_for(src: str, tmp: Path) -> Path:
    """16 kHz mono WAV of the input (any audio or video file ffmpeg can read)."""
    out = tmp / "audio.wav"
    util.run(["ffmpeg", "-nostdin", "-v", "error", "-y", "-i", src, "-vn", "-ac", "1", "-ar", "16000",
              "-c:a", "pcm_s16le", str(out)])
    return out


def _mlx(path: Path, model: str, language: str | None, prompt: str | None) -> tuple[list[dict], str | None]:
    import mlx_whisper
    r = mlx_whisper.transcribe(str(path), path_or_hf_repo=model, language=language, word_timestamps=True,
                               initial_prompt=prompt, verbose=None)
    return r["segments"], r.get("language")


def _faster(path: Path, model: str, language: str | None, prompt: str | None) -> tuple[list[dict], str | None]:
    from faster_whisper import WhisperModel
    device = os.environ.get("VK_DEVICE", "auto")
    m = WhisperModel(model, device=device, compute_type=os.environ.get("VK_COMPUTE_TYPE", "default"))
    segs, info = m.transcribe(str(path), language=language, word_timestamps=True, vad_filter=True,
                              initial_prompt=prompt)
    out = []
    for s in segs:
        out.append({"start": s.start, "end": s.end, "text": s.text,
                    "words": [{"text": w.word, "start": w.start, "end": w.end} for w in (s.words or [])]})
        print(f"\r  {s.end:7.1f} s", end="", file=sys.stderr, flush=True)
    print(file=sys.stderr)
    return out, info.language


def _scribe(path: Path, model: str, language: str | None) -> tuple[list[dict], str | None]:
    import httpx
    key = util.secret("ELEVENLABS_API_KEY", "Put it in .env (see .env.example).")
    data = {"model_id": model, "timestamps_granularity": "word", "tag_audio_events": "false"}
    if language:
        data["language_code"] = language
    with open(path, "rb") as fh:
        r = httpx.post("https://api.elevenlabs.io/v1/speech-to-text", headers={"xi-api-key": key}, data=data,
                       files={"file": (path.name, fh, "audio/wav")}, timeout=900)
    if r.status_code >= 400:
        raise VkError(f"ElevenLabs speech-to-text {r.status_code}: {r.text[:300]}")
    d = r.json()
    words = [{"text": w["text"], "start": w["start"], "end": w["end"]}
             for w in d.get("words", []) if w.get("type", "word") == "word"]
    return segments_from_words(words), d.get("language_code")


def transcribe(src: str, *, engine: str, model: str | None, language: str | None,
               prompt: str | None = None) -> dict:
    model = model or DEFAULT_MODEL[engine]
    with tempfile.TemporaryDirectory(prefix="vk-") as t:
        wav = audio_for(src, Path(t))
        dur = util.duration(wav)
        print(f"vk: transcribing {dur:.0f} s with {engine} ({model})", file=sys.stderr)
        if engine == "mlx":
            segs, lang = _mlx(wav, model, language, prompt)
        elif engine == "faster":
            segs, lang = _faster(wav, model, language, prompt)
        elif engine == "scribe":
            segs, lang = _scribe(wav, model, language)
        else:
            raise VkError(f"unknown engine {engine}")
    return transcript_doc(segs, language=lang or language, engine=engine, model=model, duration=dur)
