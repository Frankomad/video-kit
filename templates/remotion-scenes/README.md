# remotion-scenes: scene.json to video

This Remotion 4 project (pinned to `4.0.529`, React 19, TypeScript) renders a `scene.json` into video. It has two compositions that share one component tree:

| id | size | fps |
|---|---|---|
| `Main` | 1920×1080 | 30 (or `fps` from props) |
| `Vertical` | 1080×1920 | 30 (or `fps` from props) |

**Props contract:** `scene.json` *is* the input props; `src/types.ts` defines it and `src/sample.ts` is a full example. `examples/scene.example.json` in the repo root is a small one to start from.
**Styles:** `"style": "ledger" | "terminal" | "swiss" | "midnight"` (`src/styles.ts`); an explicit `theme` overrides single colours.

## Commands

```bash
npm install
npx tsc --noEmit                   # typecheck
npx remotion studio src/index.ts   # preview with the built-in sample props (every scene type)

# Render (cwd = this folder; the paths must be absolute):
npx remotion render src/index.ts Main out.mp4 --props=/abs/path/scene.json --public-dir=/abs/path/media
npx remotion render src/index.ts Vertical out.mp4 --props=/abs/path/scene.json --public-dir=/abs/path/media

# The same thing as a wrapper (any cwd; relative paths are made absolute):
./render.sh Main /abs/out.mp4 /abs/scene.json /abs/media [extra remotion flags]
```

`remotion.config.ts` sets h264, yuv420p, JPEG intermediate frames and overwrite. The fonts (Fraunces, Inter, IBM Plex Mono) are loaded through `@remotion/google-fonts`, so **the first render needs network access**.

## Duration and timing

`calculateMetadata` (in `src/metadata.ts`) runs before every render. It does five things:

- **Duration:** sets it to `max(last scene endMs, audio duration)`. The audio duration is read with `@remotion/media-parser`, falling back to `getAudioDurationInSeconds`. When `audio` is null, only the scenes count.
- **Unreadable audio:** if `audio` is set but can't be read, the render fails with a clear error. It doesn't silently render a mute video.
- **Missing words:** if `captions` is true and `words` is missing or empty, it loads `words.json` from the public dir. Both `[...]` and `{words:[...]}` are accepted.
- **Video clips:** it probes the duration of each clip, so the `video` scene knows whether to loop.
- **Missing media:** it flags image and video files that don't exist, so those scenes render a placeholder instead of hanging.

Scenes without `startMs`/`endMs` are placed one after another: a scene starts where the previous one ended and lasts until the next scene's `startMs`, or 4 s by default. The last scene is stretched to the end of the video, so the frame never goes blank while the voice-over is still playing.

Scenes crossfade over 8 frames. The outgoing scene fades out on an ease-out curve and the incoming one fades in on an ease-in curve. On top of that, each scene has its own entrance motion.

## Components (`src/`)

| file | what it does |
|---|---|
| `index.ts`, `Root.tsx` | `registerRoot`, and the two compositions with the sample `defaultProps` from `sample.ts` |
| `SceneVideo.tsx` | Paper background → scene `Sequence`s (with the crossfade and an error boundary) → film grain → brand mark → captions → voice and music audio |
| `layout.ts` | `useLayout()`: aspect-aware scale, margins and safe content box. Vertical keeps the bottom 20% clear and reserves space for captions. Main moves content down when the brand mark is on. |
| `Captions.tsx` | Word-by-word captions. Pages hold up to 6 words and break on pauses over 600 ms and at sentence ends, without leaving a 1–2 word orphan. The current word is shown in the accent colour. Main puts them in the lower third; Vertical puts them in the middle-lower area, above the bottom 20%. |
| `components/Paper.tsx` | Warm paper mottle, fine tooth, a vignette, and animated film grain (SVG `feTurbulence`) |
| `components/Bits.tsx` | `Kicker`, `SourceLine` ("SOURCE — …"), `Marker` (highlighter sweep), `RiseWords` (words rising from a clipped line), `SceneHeader` |
| `components/LowerThird.tsx` | Caption tab for image and video scenes |
| `components/Placeholder.tsx` | Neutral card shown for unknown scene types, missing media or render errors. A bad scene never crashes the render. |
| `scenes/TitleScene` | Mono kicker, a large Fraunces title rising word by word, and an accent rule |
| `scenes/BigNumberScene` | Count-up that lands about 1 s after the scene starts (`prefix`/`suffix`/`decimals`, tabular figures, a tiny pop when it lands). The label gets a marker sweep, plus a source line. |
| `scenes/LineChartScene` | SVG chart that draws left to right. It has a nice y-axis with ticks, evenly stepped x-ticks and grey series. The `highlight` series is drawn in the accent colour with an area fill and a live value on the leading dot. The end label shows the last value and ▲/▼ with the % change, in the up/down colour. Labels are spread so they don't collide. |
| `scenes/BarsScene` | Horizontal bars in the given order with staggered growth. Value labels count up with the bars. The highlighted bar uses the accent colour and the others are grey. Negative values extend left of a zero axis in the down colour, with ▼. |
| `scenes/HeadlineScene` | A clipped press-release card: torn bottom edge, tape, outlet and date masthead, the headline with a marker sweep, and grey placeholder body lines. The body text is never invented. |
| `scenes/QuoteScene` | A large accent quotation mark, a Fraunces italic quote revealed word by word, then author and source |
| `scenes/BulletsScene` | Numbered items (`01`, `02`, …) appearing one after another. Earlier items dim slightly. |
| `scenes/TimelineScene` | Events appear in sequence while the line draws to each one. The latest event is in the accent colour. Horizontal in Main, a vertical spine in Vertical. |
| `scenes/ImageScene` | `staticFile(src)` with a Ken Burns move (`push-in`, `pan-left` or `pan-right`), a vignette drifting against it for parallax, and an optional lower third |
| `scenes/VideoScene` | `OffthreadVideo`, muted and cover-fit. If the clip is shorter than the scene it loops; with `loop: false` it freezes on the last frame. Optional lower third. |

**Optional props beyond the contract.** All are tolerated and never required:

- `theme.brand` (tiny top-left mark)
- `title.subtitle`
- `bignumber.kicker`
- `bars.highlight` (a label or an array of labels), or `items[].highlight` — defaults to the first item
- `linechart.decimals` and `bars.decimals`
- `video.loop`

Assets can be given as `http(s):` or `data:` URLs; everything else goes through `staticFile()` relative to `--public-dir`.

### Render timings

Apple Silicon Mac, default concurrency. The wall-clock time includes bundling, about 5–8 s per call.

| composition | video length | wall time | per second of video |
|---|---|---|---|
| Main 1920×1080 | 24.0 s | 46.7 s | **≈1.9 s** |
| Vertical 1080×1920 | 24.0 s | 45.0 s | **≈1.9 s** |

That puts an 8–10 minute long video at roughly 15–19 minutes. Most of the per-frame cost is the full-frame SVG grain and paper filters.
