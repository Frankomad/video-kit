# video-kit handover

This file is for a person or a Claude Code session picking up video-kit on another machine. Read it once, then `README.md` (workflows) and `CLAUDE.md` (agent rules).

- **Repo:** https://github.com/Frankomad/video-kit (public)
- **State on 2026-12-11:** version 0.1.0, one initial commit. All commands below were run end to end on macOS (Apple Silicon) before the handover. 9 unit tests pass.
- **Licence:** the kit's own code has no licence file yet. The 28 bundled skills are third-party (MIT and Apache-2.0), see `skills/THIRD_PARTY.md`.

## 1. What it is

One CLI, `vk`, plus Claude Code skills, for everything around video on your own machine:

| You want to | Use |
|---|---|
| Transcribe a video or audio file (or a URL) with word timestamps | `vk transcribe` |
| Know what happened in a video: what was said AND what was shown on screen | `vk brief` (local) or `vk summarize` (adds a Claude-written summary) |
| Turn a feature demo recording into documentation steps | `vk summarize demo.mp4 --docs` |
| Key frames at every visual change | `vk frames` |
| Captions: SRT/VTT, re-cut for vertical video, burned into the picture | `vk subs`, `vk burn` |
| Edit a long recording (meeting, demo, talk) into a tight video with titles | `vk silences`, `vk recut build`, `vk recut assemble` |
| Voice-over from a written script, with word-timed captions | `vk voice` (ElevenLabs, paid) |
| A feature or idea video from text: titles, bullets, numbers, charts, quotes, voice, captions | `vk remotion scene.json` |
| Motion graphics, promo, explainer, launch video in HTML/GSAP | `vk hf ...` (HyperFrames) + the `hyperframes` skills |
| Loudness, audio extraction, downloads | `vk loudnorm`, `vk audio`, `vk fetch` |
| Check the setup | `vk doctor` |

Everything runs locally except: `vk voice` / `vk voices` and `--engine scribe` (ElevenLabs API), `vk summarize` (sends transcript and frames to Claude through the Claude Code CLI), `vk fetch` and URL inputs (yt-dlp), and the first Remotion render (Google Fonts download).

**Recording is not a `vk` command.** Record with the OS (see section 4.1), then use `vk` on the file.

## 2. Setup on a new machine

Requirements: macOS with Homebrew (Linux works, see below), Python 3.10+ via `uv`, Node 22+, and for summaries the Claude Code CLI (`claude`) logged in.

```bash
git clone https://github.com/Frankomad/video-kit.git && cd video-kit
bootstrap/install.sh --dry-run        # prints what it would do, changes nothing
bootstrap/install.sh --remotion       # brew bundle, .venv with vk, ~/.local/bin/vk link, .env from .env.example, npm install of the Remotion template
bootstrap/install.sh --skills         # optional: link the 29 skills into ${CLAUDE_CONFIG_DIR:-~/.claude}/skills so every Claude session sees them
bootstrap/install.sh --models         # optional: pre-download the Whisper model (about 1.6 GB)
vk doctor                             # everything "ok"; ELEVENLABS_API_KEY "not set" is fine unless you need voice-over
.venv/bin/python -m pytest -q         # 9 passed
```

Notes:

- **The installer never overwrites anything.** If `~/.local/bin/vk` or a skill of the same name already exists on that machine, it is left alone and reported. Check `vk doctor` and `which vk` if the machine already has another tool called `vk`.
- **Skills without installing globally:** Claude Code started inside the repo already sees all 29 skills through `.claude/skills/` (relative symlinks into `skills/`).
- **Multiple Claude config dirs:** `--skills` links into `$CLAUDE_CONFIG_DIR/skills` if that variable is set, else `~/.claude/skills`. Run it once per config dir you use.
- **ffmpeg:** must be `ffmpeg@7` (keg-only, full build). Homebrew's plain `ffmpeg` lacks `drawtext` and `libass`, so titles and burn-in fail with it. `vk` picks `/opt/homebrew/opt/ffmpeg@7/bin` (or `/usr/local/opt/...`) automatically; override with `VK_FFMPEG` / `VK_FFPROBE`.
- **Whisper:** nothing to install. When `mlx-whisper` (Apple Silicon) or `faster-whisper` (elsewhere) is missing, `vk` re-runs itself through `uv run --with <package>`. The first run downloads the model to `~/.cache/huggingface`.
- **Keys:** put `ELEVENLABS_API_KEY` (and optionally `ELEVENLABS_VOICE_ID`, `ELEVENLABS_MODEL_ID`) in `.env`. `vk` reads `./.env`, the repo `.env` and `~/.config/video-kit/.env`; shell variables win. `.env` is gitignored. Never print or commit keys.
- **Linux:** install ffmpeg (with libass and freetype), yt-dlp, uv and Node yourself, then `bootstrap/install.sh --no-brew`. `--engine faster` is the default there; set `VK_DEVICE=cuda` for a GPU.
- **Windows:** not supported or tested. WSL with the Linux steps should work.

## 3. Repo layout

| Path | Contents |
|---|---|
| `vk/cli.py` | argparse CLI, all commands; URL inputs are downloaded first (`_local_video`, max 1080p) |
| `vk/util.py` | `tool()` (finds ffmpeg@7, `VK_<NAME>` overrides), `run()`, `duration()`, `default_font()`, `load_env()`, `secret()`, `VkError` |
| `vk/words.py` | the common word format and caption logic: `load_words`, `CueRules`, `cues`, `to_srt`, `to_vtt`, `write_outputs` |
| `vk/transcribe.py` | engines `mlx`, `faster`, `scribe`; `ensure_engine` (uv re-exec); 16 kHz mono WAV conversion |
| `vk/frames.py` | key-frame detection and extraction |
| `vk/summarize.py` | `brief()` (transcript + frames + `brief.md`) and `summarize()` (`claude -p`) |
| `vk/voice.py` | ElevenLabs TTS with timestamps, script cleanup, chunking |
| `vk/media.py` | `fetch`, `extract_audio`, `loudnorm` (two-pass), `silences`, `burn` and caption `STYLES` |
| `vk/recut.py` | EDL-based editing: `Cutter`, `build`, `assemble` |
| `vk/doctor.py` | tools, ffmpeg filters, engines, font, key presence |
| `templates/remotion-scenes/` | Remotion 4.0.529 project that renders `scene.json` (own README with the full props contract) |
| `skills/` | `video/`, `motion/`, `design/`, `captions/`, `audio/` (28 third-party, unmodified) and `own/video-summary` |
| `.claude/skills/` | symlinks so Claude Code in the repo finds the skills |
| `examples/` | `edl.example.json`, `scene.example.json` |
| `bootstrap/` | `install.sh`, `Brewfile` |
| `tests/test_words.py` | pytest, no network and no models |

Media (`*.mp4 *.mov *.mkv *.webm *.m4a *.mp3 *.wav`) and `work/`, `out/`, `media/`, `.env`, `node_modules/` are gitignored. The only tracked media are the two synthetic samples in `templates/remotion-scenes/public/sample/` (a gradient still and a 3 s clip).

## 4. Recipes

### 4.1 Recording a feature or an idea

Not part of `vk`. Options:

- **macOS:** `Cmd+Shift+5` (screen, window or area, with microphone under Options), or QuickTime Player > New Screen Recording. Gives a `.mov`.
- **ffmpeg, scriptable (macOS):**
  ```bash
  ffmpeg -f avfoundation -list_devices true -i ""          # find the screen and mic indexes
  /opt/homebrew/opt/ffmpeg@7/bin/ffmpeg -f avfoundation -framerate 30 -capture_cursor 1 -i "1:0" \
    -c:v libx264 -preset veryfast -crf 20 -pix_fmt yuv420p -c:a aac -b:a 160k rec.mp4   # q to stop
  ```
  The terminal app needs Screen Recording and Microphone permission. This ffmpeg command was not run during the handover tests.
- **Browser walkthroughs driven by an agent:** Chrome DevTools screencast or Playwright `recordVideo` produce a file you can then caption and cut.

Tips: speak while you click (the transcript and the frames are then both useful for summaries and docs), pause a second between steps (cleaner cuts), record at 1080p or higher.

### 4.2 Transcribe

```bash
vk transcribe rec.mp4                                   # rec.json, rec.srt, rec.vtt, rec.txt next to it
vk transcribe rec.mp4 -o out --lang hr --prompt "Product X, Jira, Kubernetes"
vk transcribe https://... -o out                        # downloads audio first (only media you may download)
vk transcribe call.m4a --engine scribe                  # ElevenLabs Scribe, paid, uploads audio
vk transcribe rec.mp4 --formats json,txt --max-chars 32 --max-lines 1
```

Defaults: engine `mlx` on Apple Silicon, `faster` elsewhere; model `whisper-large-v3-turbo` (`scribe_v2` for scribe); language auto-detected. A 10-minute file takes about a minute on an M-series Mac after the model is cached.

### 4.3 What happened in a video (summary, notes, action items, docs)

```bash
vk brief demo.mp4 -o summary                 # local only: summary/transcript.{json,txt,srt}, summary/frames/*.jpg + frames.json, summary/brief.md
vk summarize demo.mp4 -o summary             # brief + Claude -> summary/summary.md, in the language spoken in the video
vk summarize demo.mp4 --docs                 # adds numbered how-to steps with [mm:ss] and frame files
vk summarize demo.mp4 --out-lang English --focus "bugs and decisions" --claude-model claude-sonnet-5-5
```

- `brief.md` is one timeline: `[mm:ss] SAID: ...` lines and `[mm:ss] FRAME frames/frame_mm-ss_cc.jpg` lines.
- `summary.md` sections: TL;DR; what was shown (names, values, error messages on screen); what was said; decisions, action items, owners; open questions; with `--docs` the how-to steps.
- The prompt tells Claude never to invent and to mark doubtful words with `(?)`.
- A video without audio still works: the summary is built from the frames, in the language of the on-screen text.
- `transcript.json` in the output folder is reused on the next run, so re-summarising with other options is fast.
- **Inside a Claude Code chat** you can just say "summarise this video": the `video-summary` skill runs `vk brief` and then reads every frame itself (no `claude -p`).
- **Privacy:** `summarize` sends the transcript and the frames to Claude. Only for recordings that may go to that service.

Frame tuning (`vk frames`, `vk brief`, `vk summarize` share these):

| Flag | Default | Use |
|---|---|---|
| `--threshold` | `0.004` | share of pixels that must change; `0.02` for camera footage, `0.002` for subtle UI changes |
| `--every N` | duration/10, clamped to 5..30 s | at least one frame every N seconds |
| `--max N` | 60 | cap; frames are thinned evenly |

How detection works: ffmpeg decodes at 2 fps, 160x90 grey; each frame is compared with the last kept one; a pixel counts as changed when the grey value differs by more than 24; a frame is kept when the changed share exceeds the threshold, plus the first frame, gap fillers every N seconds, and merging of frames closer than 2 s (keeping the later, settled one). A moving mouse pointer stays under the threshold. This replaced ffmpeg's scene score, which missed screen-recording changes (a dialog opening scored 0.016). Uses numpy when present, pure Python otherwise (about 5 s for a 10-minute video).

### 4.4 Captions

```bash
vk subs rec.json -o rec.srt                               # from a vk/Whisper/Scribe json or a words.json
vk subs rec.json -o vertical.srt --max-chars 32 --max-lines 1
vk subs rec.json -o media/words.json                      # millisecond word list for Remotion
vk burn rec.mp4 rec.srt -o rec.captioned.mp4 --style box  # clean | box | bold; --force-style 'FontName=Inter,FontSize=18,MarginV=30'
```

Caption rules (`CueRules`): max 42 characters per line, 2 lines, 6 s on screen, min 0.8 s; new cue at sentence end or a pause of 0.6 s+; balanced line breaks; a lone last word borrows words from the previous cue. Styles use Arial; `box` is a translucent box (libass `BorderStyle=3`).

### 4.5 Edit a long recording

```bash
vk transcribe rec.mp4 -o work --name transcript --formats json,txt
vk silences rec.mp4 work                          # work/silences.txt
cp examples/edl.example.json work/edl.json         # edit: ranges to keep, chapter titles
vk recut build work rec.mp4                       # work/seg/*.mp4 + work/plan.json
vk recut assemble work final.mp4 --title "Product tour" --subtitle "What it does" --byline "Presented by ..."
```

- Pick ranges from `work/transcript.txt` (timestamped lines). An agent can write `edl.json` from the transcript.
- `edl.json`: top level `crop` (ffmpeg filter, e.g. to crop a screen share), `accent`, `first_pre_roll`, and `segments` with `start`, `end` (first and last word to keep), optional `chapter` (lower third), `mid_chapter {at, title}`, `video_from` (picture from another time, audio stays), `cut_in` / `cut_out` (manual cut points).
- Cuts snap to the surrounding pauses with at most 0.45 s of air. `build` skips existing segments unless `--force`.
- `assemble`: title and end card only when `--title` is given, 0.5 s crossfades, 30 ms audio fades at every join, loudness -16 LUFS, 1080p30 H.264 CRF 18 + AAC. Colours via `--accent`, `--bg` (ffmpeg syntax `0xRRGGBB`); end card text `--end-text`.

### 4.6 Feature or idea video from text (Remotion)

```bash
vk voice script.md -o media --name voice                 # media/voice.mp3 + voice.words.json (+ srt/vtt)
cp media/voice.words.json media/words.json
cp examples/scene.example.json media/scene.json          # edit scenes
vk remotion media/scene.json out.mp4 --media media       # 1920x1080
vk remotion media/scene.json out_vertical.mp4 --media media --vertical   # 1080x1920
vk remotion media/scene.json out.mp4 --media media -- --crf 16          # extra Remotion flags after --
```

- `scene.json`: `fps`, `style` (`ledger`, `terminal`, `swiss`, `midnight`), optional `theme`, `audio`, `music`, `captions` (bool), `words`, and `scenes`. Scene types: `title`, `bignumber`, `linechart`, `bars`, `headline`, `quote`, `bullets`, `timeline`, `image` (Ken Burns), `video`. Each scene has `props` and optional `startMs` / `endMs`; untimed scenes follow each other, the last one stretches to the end of the audio. Full contract: `templates/remotion-scenes/src/types.ts` and its README; every scene type is shown in `src/sample.ts`.
- `vk remotion` fills `audio`, `music`, `captions`, `words` with empty defaults so the template's sample props never leak into your render, and runs `npm install` in the template on first use.
- Voice script rules (`vk voice`): Markdown headings, `<!-- comments -->` and `[[scene cues]]` are not spoken; ElevenLabs v3 tags like `[pause]` stay. Long scripts are voiced in 1,800-character parts and joined; `--speed` applies one `atempo` pass and rescales the word timings. Default model `eleven_v3`. `vk voices` lists voice ids.
- Captions on your own recording instead of a voice-over: `vk subs rec.json -o media/words.json`, put the clip in `media/`, use a `video` scene.

### 4.7 Motion graphics with HyperFrames

```bash
vk hf init promo --example=warm-grain --non-interactive
cd promo && vk hf preview          # live preview in the browser
vk hf check
vk hf render --quality draft       # then without --quality draft for the final
```

`vk hf` runs `npx -y hyperframes@0.8.82` (override with `HYPERFRAMES_VERSION`). In Claude Code, start any motion or video request with the `hyperframes` skill; it routes to the others (brief, storyboard, animation, keyframes, captions, audio, review). Always call the CLI as `vk hf ...`, not bare `npx hyperframes`, so the version stays pinned.

### 4.8 Audio and downloads

```bash
vk audio rec.mp4 rec.wav                 # wav, mp3, m4a or flac by extension
vk loudnorm in.mp4 out.mp4 --lufs -16    # two-pass; video stream copied; -14 streaming platforms, -23 broadcast
vk fetch URL -o media [--audio] [--subs] [--max-height 1080]   # only media you are allowed to download
```

## 5. Data formats

| File | Format |
|---|---|
| `<name>.json` from `vk transcribe` | `{"language", "engine", "model", "duration", "segments": [{start, end, text, words}], "words": [{text, start, end}]}`, seconds |
| `words.json` for Remotion (`vk subs -o x.json`, `vk voice`) | `[{"text", "startMs", "endMs"}]`, milliseconds |
| `load_words` also accepts | raw Whisper segments with words, ElevenLabs Scribe responses (`type: word`), and the ms list above |
| `frames.json` | `{"source", "duration", "frames": [{"t", "at", "file"}]}` (`at` is mm:ss) |
| `silences.txt` | ffmpeg silencedetect start/end lines, read by `recut` |
| `plan.json`, `filter.txt`, `assembly.json` in the recut workdir | intermediate, safe to delete |

## 6. Rules for agents (also in `CLAUDE.md`)

- Use `vk` for transcription, captions, loudness, cutting and burn-in, not ad hoc ffmpeg, unless `vk` lacks the feature (then consider adding it to `vk`).
- Paid or uploading calls (`vk voice`, `--engine scribe`, `vk summarize`) only when the user asked for them or agreed.
- `vk fetch` and URL inputs only for media the user may download.
- Never commit media, transcripts of other people's recordings, or `.env`. Never print API keys.
- Run `.venv/bin/python -m pytest -q` after changing `vk/`.

## 7. Known limits and gotchas

- **ffmpeg build** is the most common failure; `vk doctor` lists missing filters.
- **First Whisper run** downloads about 1.6 GB; first Remotion render needs network for fonts; first `vk hf` downloads the HyperFrames package.
- **`vk summarize` needs the `claude` CLI** on PATH and logged in. It calls `claude -p --allowedTools Read --output-format text` with the output folder as working directory. Without Claude Code, `vk brief` still produces everything locally and `brief.md` plus the frames can go to any multimodal model.
- **Voice-over is ElevenLabs only.** There is no local TTS backend yet.
- **No `vk record`.** Recording is done with OS tools (4.1).
- **Title cards in `recut`** use `default_font()`: `VK_FONT`, then Helvetica, SF, DejaVu, Arial, then `fc-match`.
- **Very long recordings:** `--max 60` frames caps the summary input; raise it for hour-long videos, or summarise per part.
- **Windows** untested.

Bugs already fixed (do not reintroduce):

- Remotion renders showed the template's sample captions: missing keys are now filled before rendering.
- `--vertical` was swallowed when it followed the scene path: extra Remotion flags are now a `nargs="*"` positional after `--`.
- Caption box style `BorderStyle=4` produced blobs: now `BorderStyle=3`.
- A sentence-final word alone in the last cue: `_fix_orphans` moves 1 or 2 words over.
- Scene-score frame detection missed UI changes: replaced with pixel-change detection (4.3).
- Summary language was hard-coded: it now follows the video unless `--out-lang` is given.

## 8. Ideas for next steps

- `vk record` wrapping ffmpeg avfoundation / x11grab / gdigrab with mic selection.
- A local TTS backend next to ElevenLabs.
- `vk summarize --model-cmd` to use another LLM CLI instead of `claude -p`.
- Chapters and highlights from the summary written straight into an `edl.json` draft.
- A licence file for the kit's own code (the owner's choice).
- CI running `pytest` on push.
