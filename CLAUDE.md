# video-kit

Local video toolkit. The CLI is `vk` (`.venv/bin/vk`, or `vk` on PATH after `bootstrap/install.sh`).
Run `vk <command> -h` for the options; `README.md` has the workflows.

- For any video request (motion graphics, explainers, promos, captions on footage), start with the
  `hyperframes` skill; run the HyperFrames CLI as `vk hf ...` (pinned version), not bare `npx hyperframes`.
- Summarising a recording (said + shown): the `video-summary` skill (`vk brief`, then read every frame).
- Transcription, subtitles, loudness, cutting and burn-in: use `vk`, not ad hoc ffmpeg, unless `vk` lacks the feature.
- Paid or uploading calls (`vk voice`, `vk transcribe --engine scribe`) only when the user asked for them.
- `vk fetch` only for media the user may download.
- Never commit media, transcripts of other people's recordings, or `.env`. Never print API keys.
- Tests: `.venv/bin/python -m pytest -q` (no network, no models).
