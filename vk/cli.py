"""vk: local video toolkit. Run `vk <command> -h` for the options of one command."""
from __future__ import annotations

import argparse
import json
import os
import subprocess
import sys
from pathlib import Path

from . import __version__, util
from .util import VkError

HYPERFRAMES_VERSION = os.environ.get("HYPERFRAMES_VERSION", "0.8.82")


def _rules(a):
    from .words import CueRules
    return CueRules(max_chars=a.max_chars, max_lines=a.max_lines, max_dur=a.max_dur)


def _cue_args(p):
    p.add_argument("--max-chars", type=int, default=42, help="characters per caption line (default 42; 32 suits vertical video)")
    p.add_argument("--max-lines", type=int, default=2, help="lines per caption (default 2; 1 for punchy vertical captions)")
    p.add_argument("--max-dur", type=float, default=6.0, help="seconds a caption stays at most (default 6)")


def _formats(s: str) -> list[str]:
    fs = [x.strip() for x in s.split(",") if x.strip()]
    bad = [f for f in fs if f not in ("json", "srt", "vtt", "txt")]
    if bad:
        raise VkError(f"unknown format(s) {', '.join(bad)} (json, srt, vtt, txt)")
    return fs


def cmd_doctor(a):
    from .doctor import report
    return report()


def cmd_fetch(a):
    from .media import fetch
    p = fetch(a.url, Path(a.out), audio_only=a.audio, subs=a.subs, max_height=a.max_height)
    print(p)


def cmd_transcribe(a):
    from . import transcribe as T
    from .words import write_outputs
    engine = T.pick_engine(a.engine)
    T.ensure_engine(engine, sys.argv[1:])
    src = a.input
    out_dir = Path(a.out)
    if src.startswith(("http://", "https://")):
        from .media import fetch
        src = str(fetch(src, out_dir, audio_only=True))
        print(f"vk: downloaded {src}", file=sys.stderr)
    elif not Path(src).exists():
        raise VkError(f"{src} does not exist")
    name = a.name or Path(src).stem
    doc = T.transcribe(src, engine=engine, model=a.model, language=a.lang, prompt=a.prompt)
    for p in write_outputs(doc, out_dir, name, _formats(a.formats), _rules(a)):
        print(p)
    print(f"vk: {len(doc['words'])} words, language {doc['language']}", file=sys.stderr)


def _local_video(a) -> str:
    src = a.input
    if src.startswith(("http://", "https://")):
        from .media import fetch
        src = str(fetch(src, Path(a.out), max_height=1080))
        print(f"vk: downloaded {src}", file=sys.stderr)
    elif not Path(src).exists():
        raise VkError(f"{src} does not exist")
    return src


def cmd_frames(a):
    from .frames import extract
    src = _local_video(a)
    fr = extract(src, Path(a.out), every=a.every, max_frames=a.max, threshold=a.threshold)
    print(f"{a.out} ({len(fr)} frames, index in frames.json)")


def cmd_brief(a):
    from . import transcribe as T
    from .summarize import brief, summarize
    engine = T.pick_engine(a.engine)
    T.ensure_engine(engine, sys.argv[1:])
    src = _local_video(a)
    out = Path(a.out)
    p = brief(src, out, engine=engine, model=a.model, language=a.lang, prompt=a.prompt, every=a.every,
              max_frames=a.max, threshold=a.threshold)
    print(p)
    if a.cmd == "summarize":
        s = summarize(out, lang=a.out_lang, focus=a.focus, docs=a.docs, claude_model=a.claude_model)
        print(s)


def cmd_subs(a):
    from .words import cues, load_words, to_srt, to_vtt
    words = load_words(a.transcript)
    out = Path(a.out) if a.out else Path(a.transcript).with_suffix(".srt")
    if out.suffix == ".json":       # word list in milliseconds, the format the Remotion template reads
        out.write_text(json.dumps([{"text": w["text"], "startMs": round(w["start"] * 1000),
                                    "endMs": round(w["end"] * 1000)} for w in words], ensure_ascii=False))
    else:
        cs = cues(words, _rules(a))
        out.write_text(to_vtt(cs) if out.suffix == ".vtt" else to_srt(cs))
    print(out)


def cmd_burn(a):
    from .media import burn
    print(burn(a.video, a.subs, Path(a.out), style=a.style, force_style=a.force_style, crf=a.crf))


def cmd_voice(a):
    from . import voice as V
    from .words import write_outputs
    text = sys.stdin.read() if a.text == "-" else (Path(a.text).read_text() if Path(a.text).is_file() else a.text)
    voice_id = a.voice_id or os.environ.get("ELEVENLABS_VOICE_ID")
    if not voice_id:
        raise VkError("pass --voice-id or set ELEVENLABS_VOICE_ID (list them with: vk voices)")
    r = V.synthesize(text, Path(a.out), a.name, voice_id=voice_id,
                     model_id=a.model or os.environ.get("ELEVENLABS_MODEL_ID") or V.DEFAULT_MODEL,
                     speed=a.speed, language=a.lang, stability=a.stability)
    print(r["audio"])
    for p in write_outputs(r["doc"], Path(a.out), a.name, _formats(a.formats), _rules(a)):
        print(p)
    print(f"vk: {r['duration']:.1f} s, {r['characters']} characters in {r['parts']} request(s)", file=sys.stderr)


def cmd_voices(a):
    from .voice import voices
    for v in voices():
        labels = ", ".join(f"{k}={x}" for k, x in v["labels"].items() if x)
        print(f"{v['voice_id']}  {v['name']:<28} {v['category']:<12} {labels}")


def cmd_audio(a):
    from .media import extract_audio
    print(extract_audio(a.input, Path(a.out)))


def cmd_loudnorm(a):
    from .media import loudnorm
    print(loudnorm(a.input, Path(a.out), lufs=a.lufs, tp=a.tp))


def cmd_silences(a):
    from .media import silences
    out = Path(a.workdir) / "silences.txt"
    pairs = silences(a.input, out, noise=a.noise, min_dur=a.min)
    print(f"{out} ({len(pairs)} silences)")


def cmd_recut_build(a):
    from .recut import build
    build(Path(a.workdir), a.source, edl_path=Path(a.edl) if a.edl else None,
          transcript=Path(a.transcript) if a.transcript else None, force=a.force)


def cmd_recut_assemble(a):
    from .recut import assemble
    assemble(Path(a.workdir), Path(a.output), title=a.title, subtitle=a.subtitle, byline=a.byline,
             end_text=a.end_text, accent=a.accent, bg=a.bg, lufs=a.lufs)
    print(a.output)


def cmd_remotion(a):
    tpl = util.REPO / "templates" / "remotion-scenes"
    scene = Path(a.scene).resolve()
    media = Path(a.media).resolve() if a.media else scene.parent
    out = Path(a.out).resolve()
    if not (tpl / "node_modules").exists():
        util.run(["npm", "install", "--no-fund", "--no-audit"], cwd=tpl)
    comp = "Vertical" if a.vertical else "Main"
    # Remotion merges the props over the template's sample props, so fill every top-level key the
    # scene leaves out; otherwise the sample's captions would show up. words: [] makes the template
    # load words.json from the media folder.
    props = {"audio": None, "music": None, "captions": False, "words": [], **json.loads(scene.read_text())}
    import tempfile
    with tempfile.NamedTemporaryFile("w", suffix=".json", prefix="vk-props-", delete=False) as fh:
        json.dump(props, fh)
    try:
        return subprocess.call([util.tool("npx"), "remotion", "render", "src/index.ts", comp, str(out),
                                f"--props={fh.name}", f"--public-dir={media}"] + a.extra, cwd=tpl)
    finally:
        os.unlink(fh.name)


def cmd_hf(a):
    args = a.args[1:] if a.args[:1] == ["--"] else a.args
    return subprocess.call([util.tool("npx"), "-y", f"hyperframes@{HYPERFRAMES_VERSION}"] + args)


def parser() -> argparse.ArgumentParser:
    ap = argparse.ArgumentParser(prog="vk", description=__doc__)
    ap.add_argument("--version", action="version", version=f"vk {__version__}")
    sub = ap.add_subparsers(dest="cmd", required=True, metavar="<command>")

    p = sub.add_parser("doctor", help="check installed tools, ffmpeg filters, engines and keys")
    p.set_defaults(fn=cmd_doctor)

    p = sub.add_parser("fetch", help="download a video or its audio with yt-dlp (only media you may download)")
    p.add_argument("url")
    p.add_argument("-o", "--out", default=".", help="output folder (default .)")
    p.add_argument("--audio", action="store_true", help="audio only (m4a)")
    p.add_argument("--subs", action="store_true", help="also download existing subtitles as SRT")
    p.add_argument("--max-height", type=int, help="e.g. 1080")
    p.set_defaults(fn=cmd_fetch)

    p = sub.add_parser("transcribe", help="speech to text with word timestamps -> json, srt, vtt, txt")
    p.add_argument("input", help="audio or video file, or a URL (downloaded with yt-dlp)")
    p.add_argument("-o", "--out", default=".", help="output folder (default .)")
    p.add_argument("--name", help="output base name (default: the input's name)")
    p.add_argument("--engine", choices=["mlx", "faster", "scribe"], help="default: mlx on Apple Silicon, else faster")
    p.add_argument("--model", help="engine model (defaults: whisper-large-v3-turbo, scribe_v2)")
    p.add_argument("--lang", help="language code such as en, hr, de (default: detect)")
    p.add_argument("--prompt", help="names and terms to spell right (Whisper initial prompt)")
    p.add_argument("--formats", default="json,srt,vtt,txt", help="comma list (default json,srt,vtt,txt)")
    _cue_args(p)
    p.set_defaults(fn=cmd_transcribe)

    def frame_args(p):
        p.add_argument("--every", type=float, help="at least one frame every N seconds (default: duration/10, 5 to 30)")
        p.add_argument("--max", type=int, default=60, help="at most this many frames (default 60)")
        p.add_argument("--threshold", type=float, default=0.004,
                       help="share of pixels that must change for a new frame (default 0.004 = 0.4%%; raise it for camera footage)")

    p = sub.add_parser("frames", help="key frames at every visual change (slides, screens, cuts) -> jpg + frames.json")
    p.add_argument("input", help="video file or URL")
    p.add_argument("-o", "--out", default="frames")
    frame_args(p)
    p.set_defaults(fn=cmd_frames)

    for name, hlp in (("brief", "transcript + key frames + one timeline (brief.md), all local"),
                      ("summarize", "brief, then Claude summarises what was said AND shown -> summary.md")):
        p = sub.add_parser(name, help=hlp)
        p.add_argument("input", help="video file or URL")
        p.add_argument("-o", "--out", default="summary", help="output folder (default ./summary)")
        p.add_argument("--engine", choices=["mlx", "faster", "scribe"])
        p.add_argument("--model", help="transcription model")
        p.add_argument("--lang", help="spoken language, e.g. hr or en (default: detect)")
        p.add_argument("--prompt", help="names and terms to spell right")
        frame_args(p)
        if name == "summarize":
            p.add_argument("--out-lang", help="language of the summary, e.g. English or Croatian (default: the language spoken in the video)")
            p.add_argument("--focus", help="what matters most, e.g. 'bugs shown' or 'decisions'")
            p.add_argument("--docs", action="store_true", help="add step-by-step how-to for documentation")
            p.add_argument("--claude-model", help="model for claude -p (default: the CLI's default)")
        p.set_defaults(fn=cmd_brief)

    p = sub.add_parser("subs", help="captions from a transcript or words file -> srt, vtt, or words.json (ms, for Remotion)")
    p.add_argument("transcript", help="transcript json, Whisper or Scribe json, or a words.json")
    p.add_argument("-o", "--out", help="output .srt, .vtt or .json (default: next to the input, .srt)")
    _cue_args(p)
    p.set_defaults(fn=cmd_subs)

    p = sub.add_parser("burn", help="burn subtitles into the picture")
    p.add_argument("video")
    p.add_argument("subs", help=".srt, .vtt or .ass")
    p.add_argument("-o", "--out", required=True)
    p.add_argument("--style", default="clean", choices=["clean", "box", "bold"])
    p.add_argument("--force-style", help="raw libass style, e.g. 'FontName=Inter,FontSize=18,MarginV=30'")
    p.add_argument("--crf", type=int, default=18)
    p.set_defaults(fn=cmd_burn)

    p = sub.add_parser("voice", help="voice-over with ElevenLabs -> mp3 + word timings + captions")
    p.add_argument("text", help="a .txt/.md file, the text itself, or - for stdin")
    p.add_argument("-o", "--out", default=".", help="output folder (default .)")
    p.add_argument("--name", default="voice", help="output base name (default voice)")
    p.add_argument("--voice-id", help="default: ELEVENLABS_VOICE_ID")
    p.add_argument("--model", help="default: ELEVENLABS_MODEL_ID or eleven_v3")
    p.add_argument("--speed", type=float, default=1.0, help="atempo after voicing, e.g. 1.1")
    p.add_argument("--lang", help="language code, e.g. hr")
    p.add_argument("--stability", type=float, help="0..1")
    p.add_argument("--formats", default="json,srt,vtt", help="caption files to write (default json,srt,vtt)")
    _cue_args(p)
    p.set_defaults(fn=cmd_voice)

    p = sub.add_parser("voices", help="list the ElevenLabs voices on the account")
    p.set_defaults(fn=cmd_voices)

    p = sub.add_parser("audio", help="extract the audio track (wav, mp3, m4a, flac by extension)")
    p.add_argument("input")
    p.add_argument("out")
    p.set_defaults(fn=cmd_audio)

    p = sub.add_parser("loudnorm", help="two-pass loudness normalisation (video copied untouched)")
    p.add_argument("input")
    p.add_argument("out")
    p.add_argument("--lufs", type=float, default=-16.0, help="-16 web/podcast (default), -14 YouTube/Spotify, -23 broadcast")
    p.add_argument("--tp", type=float, default=-1.5, help="true peak ceiling in dB (default -1.5)")
    p.set_defaults(fn=cmd_loudnorm)

    p = sub.add_parser("silences", help="detect pauses -> WORKDIR/silences.txt (for recut)")
    p.add_argument("input")
    p.add_argument("workdir")
    p.add_argument("--noise", default="-35dB")
    p.add_argument("--min", type=float, default=0.25, help="shortest pause in seconds (default 0.25)")
    p.set_defaults(fn=cmd_silences)

    p = sub.add_parser("recut", help="cut a long recording into an edited video (build, then assemble)")
    rs = p.add_subparsers(dest="step", required=True, metavar="<step>")
    b = rs.add_parser("build", help="cut the EDL ranges into segments with chapter titles")
    b.add_argument("workdir")
    b.add_argument("source")
    b.add_argument("--edl", help="default WORKDIR/edl.json")
    b.add_argument("--transcript", help="default WORKDIR/transcript.json")
    b.add_argument("--force", action="store_true", help="re-render existing segments")
    b.set_defaults(fn=cmd_recut_build)
    s = rs.add_parser("assemble", help="join segments with title and end cards, crossfades, loudness")
    s.add_argument("workdir")
    s.add_argument("output")
    s.add_argument("--title", help="title and end card text (no cards without it)")
    s.add_argument("--subtitle", default="")
    s.add_argument("--byline", default="")
    s.add_argument("--end-text", default="Thank you")
    s.add_argument("--accent", default="0x2F80ED", help="accent colour, ffmpeg syntax")
    s.add_argument("--bg", default="0x0F1B2D", help="card background colour")
    s.add_argument("--lufs", type=float, default=-16.0)
    s.set_defaults(fn=cmd_recut_assemble)

    p = sub.add_parser("remotion", help="render a scene.json with templates/remotion-scenes")
    p.add_argument("scene")
    p.add_argument("out")
    p.add_argument("--vertical", action="store_true", help="1080x1920 instead of 1920x1080")
    p.add_argument("--media", help="folder with the audio, images and clips (default: the scene's folder)")
    p.add_argument("extra", nargs="*", help="extra remotion flags, after --")
    p.set_defaults(fn=cmd_remotion)

    p = sub.add_parser("hf", help=f"run the HyperFrames CLI (npx hyperframes@{HYPERFRAMES_VERSION}), e.g. vk hf init my-video")
    p.add_argument("args", nargs=argparse.REMAINDER)
    p.set_defaults(fn=cmd_hf)
    return ap


def main(argv: list[str] | None = None) -> int:
    util.load_env()
    a = parser().parse_args(argv)
    if getattr(a, "extra", None) and a.extra[:1] == ["--"]:
        a.extra = a.extra[1:]
    try:
        return a.fn(a) or 0
    except VkError as e:
        print(f"vk: {e}", file=sys.stderr)
        return 1
    except KeyboardInterrupt:
        return 130


if __name__ == "__main__":
    sys.exit(main())
