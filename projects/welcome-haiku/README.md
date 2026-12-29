![Opus 5.5, newly hatched Haiku 5.5 in its eggshell hat, and Sonnet 5.5 smile on the beach beside "HAIKU 5.5" written in the sand](banner.jpg)

# Welcome Haiku

Haiku 5.5 hatches into the Claude family alongside Sonnet 5.5 and Opus 5.5, with a hint that a fourth sibling,
Fable 5.5, is on the way. A ~103-second toy-diorama short, all procedural: Three.js rendering, and a score and sound
design synthesized from scratch in Node.

**Watch:** [YouTube](https://youtu.be/4zkFZCCEQkg)

## Model

| | |
| --- | --- |
| **Model** | not recorded |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | not available |
| **Tokens** | not available (built in an October–November 2026 session whose transcript is no longer stored on this Mac) |
| **Finished** | Oct 7, 2026 |

## Generate the video

Requires macOS with Google Chrome at `/Applications/Google Chrome.app` (driven headless through Puppeteer on the
GPU), Node 22 or later, npm, and FFmpeg with libx264 and AAC encoding. There are no image or audio assets; the two
fonts come from npm (`@fontsource`). From this folder:

```sh
npm ci
node audio/render.mjs
node tools/export.mjs --fps 60
```

`audio/render.mjs` writes the score and sound design to `out/soundtrack.wav` (plus stems in `out/audio/`, ~10 s).
`tools/export.mjs` renders every frame and muxes the soundtrack into `out/welcome-haiku.mp4` (1920×1080, 60 fps,
103 s, AAC 320k).

Interactive scrubber with music at http://localhost:5300 (Play, shot picker, `?t=42` to jump):

```sh
npm run dev
```

Contact sheet of any shot (ids in `src/core/timeline.js`), written to `out/stills/`:

```sh
node tools/still.mjs --shot s05_hatch --n 9 --sheet out/stills/s05.png
```
