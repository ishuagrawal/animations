![Two hands hold up a tablet showing Claude's 70-star party, with confetti](banner.jpg)

# Skills 70 Stars Thank-You

A ~33-second thank-you for 70+ stars on [ishuagrawal/skills](https://github.com/ishuagrawal/skills) in the style of allkustom's
IKEA "Together" motion piece: the 70th star lands, and Claude throws a party that `video-by-reference` restyles with every reference it's handed.

## Model

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`) in Claude Code on the web
- **Reasoning effort:** not recorded
- **Tokens:** 0.31M output, 100M cache-read, 0.64M cache-write (1h) and ~500 uncached input tokens for the whole session (as
  reported in that session; it ran in the cloud and its transcript isn't stored locally)
- **Estimated API cost:** ≈ $32 (tokens × current API list prices)

## Generate the video

Requires Node 22+, `ffmpeg` on `PATH`, and Playwright's `chrome-headless-shell` (or Google Chrome). From this folder:

```bash
npm install
```

```bash
node render/render.mjs --audio-only
```

```bash
node render/render.mjs --reuse-audio
```

Writes `out/skills-70-stars-thank-you.mp4` (1920×1080, 24 fps, soundtrack synthesized in-browser). Optional flags:
`--from 8 --to 12` (partial render), `--stills 8.4,21.0` (PNG stills).

To preview live in a browser (space = play, ←/→ = step), serve the repo root on this project's port:

```bash
npx serve -l 4105 ../..
```

then open http://localhost:4105/projects/skills-70-stars-thank-you/
