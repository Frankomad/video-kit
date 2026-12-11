# Skills

28 Claude Code skills from public repositories, unmodified, plus `own/video-summary` (this kit's own); groups, sources and licences in
`THIRD_PARTY.md`, exact upstream versions in `skills-lock.json`.

- Inside this repo they load through `.claude/skills` (relative links).
- Everywhere: `bootstrap/install.sh --skills` links them into `~/.claude/skills`
  (or `$CLAUDE_CONFIG_DIR/skills`) without overwriting skills that already exist.
- Refresh from upstream: `npx -y skills@1.7.0 experimental_install` in a folder with `skills-lock.json`
  (fetches current upstream, which may differ from these copies).

The `hyperframes` router mentions workflows that are not included (media-use, product-launch-video,
music-to-video, pr-to-video, slideshow, talking-head-recut, remotion-to-hyperframes); install them
from heygen-com/hyperframes if needed.
