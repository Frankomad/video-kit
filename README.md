# video-kit

Make, transcribe, summarise, caption, voice and cut video on your own machine.

`vk` is one command-line tool over ffmpeg, Whisper, yt-dlp, ElevenLabs, HyperFrames and Remotion.
The kit also bundles 28 Claude Code skills for motion graphics and video editing.
Transcription, captions, cutting and rendering all run locally. Only `vk voice`, `--engine scribe`
and an explicit `vk fetch` reach the network.

| Task | Command |
|---|---|
| Transcribe a file or a URL, with word timestamps | `vk transcribe talk.mp4` writes `talk.json`, `.srt`, `.vtt` and `.txt` |
| Summarise a recording: what was said AND shown, action items, doc steps | `vk summarize demo.mp4 --docs` writes `summary/summary.md` |
| Key frames at every visual change (slides, screens, dialogs) | `vk frames demo.mp4 -o frames` |
| Re-cut captions (shorter lines, vertical video, Remotion words) | `vk subs talk.json -o talk.srt --max-chars 32 --max-lines 1` |
| Burn captions into the picture | `vk burn talk.mp4 talk.srt -o talk.captioned.mp4 --style box` |
| Voice-over from a script, with captions | `vk voice script.md -o out` writes `voice.mp3`, `voice.srt`, `voice.words.json` |
| Turn a long recording into an edited video | `vk silences`, then `vk recut build`, then `vk recut assemble` (see below) |
| Normalise loudness | `vk loudnorm in.mp4 out.mp4 --lufs -14` |
| Extract audio | `vk audio in.mp4 out.wav` |
| Download media you are allowed to download | `vk fetch URL [--audio] [--subs]` |
| Render a `scene.json` (titles, charts, quotes, captions) | `vk remotion scene.json out.mp4 [--vertical]` |
| HTML/GSAP motion graphics and video compositions | `vk hf init my-video`, then `cd my-video && vk hf preview`, then `vk hf render` |
| Check the setup | `vk doctor` |

## Install

macOS:

```bash
git clone <this repo> video-kit && cd video-kit
bootstrap/install.sh --dry-run           # shows what it would do
bootstrap/install.sh --remotion          # add --skills to link the skills into Claude Code, --models to pre-download Whisper
vk doctor
```

The installer does four things:

- installs `ffmpeg@7`, `yt-dlp`, `uv` and `node` with Homebrew;
- creates `.venv` with `vk` in it, and links `vk` into `~/.local/bin`;
- copies `.env.example` to `.env`;
- overwrites nothing that already exists.

**Linux:** install ffmpeg (a full build with libass and freetype), yt-dlp, uv and Node 22+ yourself.
Then run `bootstrap/install.sh --no-brew`.

**Plain pip:** run `pip install -e '.[faster]'` (or `.[mlx]` on Apple Silicon). This installs `vk` together with a Whisper engine.

**ffmpeg build:** Homebrew's plain `ffmpeg` formula is a slim build without `drawtext` and `libass`, so titles and burn-in fail with it.
`vk` prefers the keg-only `ffmpeg@7` automatically. `vk doctor` lists any missing filters.

## Transcription

```bash
vk transcribe interview.mp4 --lang de                      # local Whisper, best model, German
vk transcribe https://example.com/video -o work            # downloads the audio with yt-dlp first
vk transcribe demo.mp4 --prompt "HyperFrames, Remotion"    # spell names and jargon right
vk transcribe call.m4a --engine scribe                     # ElevenLabs Scribe (paid, uploads the audio)
```

| Engine | Where | Default model |
|---|---|---|
| `mlx` | Apple Silicon; the default there | `mlx-community/whisper-large-v3-turbo` |
| `faster` | Any CPU or CUDA; the default elsewhere | `large-v3-turbo` |
| `scribe` | ElevenLabs API | `scribe_v2` |

- **No setup for the local engines.** When an engine's package is missing and `uv` is installed, `vk` re-runs itself with the package.
- **Model download.** The first run downloads the model (about 1.6 GB) into `~/.cache/huggingface`.

Output `<name>.json` has `segments` and a flat `words` list, with times in seconds. The `.txt` has timestamped lines, which helps when picking cut ranges.
Captions follow common subtitle rules:

- at most 42 characters per line and 2 lines;
- at most 6 s on screen;
- a new caption at each sentence end and each pause of 0.6 s or more;
- balanced line breaks, and no lone last word.

## Summarising a video (demo, meeting, walkthrough, bug report)

```bash
vk summarize demo.mp4 --docs                    # -> summary/summary.md, in the language spoken in the video
vk summarize https://... --out-lang Croatian --focus "bugs and decisions"
vk brief demo.mp4 -o summary                    # local part only: transcript + key frames + brief.md
```

`vk brief` does everything locally:

- transcribes the audio;
- saves a still at every visual change (a new slide, screen or dialog, or a cut), plus regular samples;
- writes `brief.md`, one timeline of `SAID:` lines and `FRAME` images.

`vk summarize` then has Claude read the timeline and look at every frame. This runs through the Claude Code CLI (`claude -p`, your own login).
Claude writes `summary.md` with these sections:

- TL;DR;
- what was shown, with `[mm:ss]` and the names, values and error messages on screen;
- what was said;
- decisions, action items and owners;
- open questions;
- with `--docs`, numbered how-to steps that point to the frames.

It never invents content and marks uncertain words with `(?)`.

**Data:** the transcript and the frames go to Claude, so use it only for recordings you may share with that service.
Inside Claude Code you can just say "summarise this video" (skill `video-summary`).

Change detection compares each frame with the last kept one: what share of the pixels changed clearly.
This catches changes in screen recordings that a classic scene detector misses, such as a line of text or a dialog.
A moving mouse pointer stays below the threshold.

- `--threshold 0.02`: for camera footage.
- `--threshold 0.002`: for very subtle UI changes.
- `--max N`: caps the number of frames (default 60).

## Voice-over (ElevenLabs)

Put `ELEVENLABS_API_KEY` (and optionally `ELEVENLABS_VOICE_ID`) in `.env`. Then:

```bash
vk voices                                                   # list voice ids
vk voice script.md -o out --voice-id <id> --lang hr --speed 1.1
```

How the script is read:

- Markdown headings, `<!-- comments -->` and `[[scene cues]]` are not voiced.
- ElevenLabs v3 audio tags such as `[pause]` or `[excited]` are kept.

Long scripts are voiced in parts of 1,800 characters, joined, and sped up with one `atempo` pass. The word timings are rescaled to match.

## Turning a long recording into an edited video

For a meeting, screen share, talk or interview:

```bash
vk transcribe rec.mp4 -o work --name transcript --formats json,txt
vk silences rec.mp4 work
cp examples/edl.example.json work/edl.json        # list the ranges to keep and the chapter titles
vk recut build work rec.mp4
vk recut assemble work final.mp4 --title "Product tour" --subtitle "What it does" --byline "Presented by ..."
```

The ranges go in `edl.json`. Each segment takes:

- **`start` / `end`:** the times of the first and last word to keep. Cuts snap to the pauses around them, with up to 0.45 s of air.
- **`chapter`:** an optional lower-third title.
- **`mid_chapter`:** `{"at", "title"}`, a title shown inside a segment.
- **`video_from`:** shows the picture from another time while the audio stays.
- **`cut_in` / `cut_out`:** manual overrides of the cut points.

The file also takes `crop` (an ffmpeg filter for screen shares) and `accent` (the colour of the titles).

The output is a 1080p30 H.264 video at CRF 18 with AAC audio:

- a title card and an end card, joined with a fade through black;
- 0.5 s crossfades between segments;
- 30 ms audio fades at every join, so there are no clicks;
- loudness normalised to -16 LUFS.

Leave out `--title` for no cards.

## Rendering

**Remotion** (`templates/remotion-scenes`) turns a `scene.json` into video:

- **Scene types:** `title`, `bignumber`, `linechart`, `bars`, `headline`, `quote`, `bullets`, `timeline`, `image` (Ken Burns move), `video`.
- **Captions:** word-timed, from `words.json`.
- **Styles:** 4 (`ledger`, `terminal`, `swiss`, `midnight`).
- **Formats:** 16:9 and 9:16.

`examples/scene.example.json` is a starting point; the template README has the full contract.
The full pipeline from script to video:

```bash
vk voice script.md -o media --name voice           # voice.mp3 + voice.words.json
cp media/voice.words.json media/words.json
vk remotion scene.json out.mp4 --media media       # scene.json: "audio": "voice.mp3", "captions": true
```

For your own recording, use `vk subs talk.json -o media/words.json`. It writes the millisecond word list that the template reads.

**HyperFrames** (HTML + GSAP compositions, rendered by headless Chrome) runs through `vk hf`. The version is pinned to 0.8.82; set `HYPERFRAMES_VERSION` to change it.
For example: `vk hf init promo --example=warm-grain --non-interactive`, then `vk hf preview`, `vk hf check` and `vk hf render --quality draft`.
The skills in `skills/` teach Claude Code the whole HyperFrames workflow: brief, storyboard, animation, captions, audio, keyframes and review.

## Claude Code skills

`skills/` holds 28 skills from public repos, unmodified, plus the kit's own `video-summary`.

| Group | Skills |
|---|---|
| `video/` | hyperframes (the entry point for any video request), hyperframes-cli, hyperframes-core, general-video, faceless-explainer, reel-export |
| `motion/` | hyperframes-animation, hyperframes-keyframes, motion-graphics, motion-effects, motion-brief-writer, animated-chart, apple-launch-film, launch-video, loop-cover, milestone-reveal, model-showdown, newsletter-promo, title-sequence-3d, vox-explainer |
| `design/` | hyperframes-creative, brand-intake, apple-design, animation-vocabulary, improve-animations, review-animations |
| `captions/` | embedded-captions (35 caption styles for talking-head footage) |
| `audio/` | hyperframes-audio (fades, ducking, voice-over carve) |
| `own/` | video-summary (summarise a recording from speech and screen, docs steps; uses `vk brief`) |

Where the skills are available:

- **In this repo:** Claude Code started here sees them through `.claude/skills`.
- **Everywhere:** run `bootstrap/install.sh --skills`.

Sources and licences (Apache-2.0 and MIT) are in `skills/THIRD_PARTY.md`.
`skills/skills-lock.json` records the exact upstream versions.

## Layout

| Path | Contents |
|---|---|
| `vk/` | the CLI (Python 3.10+, one dependency: httpx) |
| `templates/remotion-scenes/` | the Remotion project used by `vk remotion` |
| `skills/` | Claude Code skills |
| `examples/` | `edl.example.json`, `scene.example.json` |
| `bootstrap/` | `install.sh`, `Brewfile` |
| `tests/` | `pytest` (no network, no models) |

Picking the kit up on another machine or in another Claude session: read [`docs/HANDOVER.md`](docs/HANDOVER.md).

Media files (`*.mp4`, `*.mov`, `*.wav`, ...) and `work/`, `out/`, `media/` are gitignored, so recordings never land in git by accident.
