![Title card: plain orange Clawd on a cream card split diagonally by its glowing cyan other side, under "CLAWD" and "DUAL MODE"](banner.jpg)

# Clawd Dual Mode

A 51-second short made entirely in code (Three.js and Web Audio): Clawd in six roles (code, write, research, debug,
analyze, design), each on its own colour card in a costume, each flipping to its wild other side on the downbeat.

**Watch:** [YouTube](https://youtu.be/lLLbADhI8r8)

## Model

| | |
| --- | --- |
| **Model** | not recorded |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | not available |
| **Tokens** | not available (built in an October–November 2026 session whose transcript is no longer stored on this Mac) |
| **Finished** | Oct 2, 2026 |

## Generate the video

Requires macOS, Node 20 or later, npm, Google Chrome (rendered headless through Playwright with WebGL on Metal) and
FFmpeg with libx264 and AAC encoding on `PATH`. No input images or sound files: the score, foley and every model are
generated at runtime, and the fonts come from npm. From this folder:

```sh
npm ci
node render.mjs all
```

Renders the score to `out/audio.wav` and 1536 frames to `out/video.mp4`, then muxes them into `clawd-dual-mode.mp4`
(1920×1080, 30 fps, 51.2 s).

Single frames and contact sheets (times in seconds `12.4`, global beats `b31`, or section beats `code@8`):

```sh
node render.mjs still debug@9 check            # out/stills/check.png at 1080p
node render.mjs sheet code@7.9 code@8.1        # out/sheet.png
```

To preview live in a browser (space = pause, R = restart, ←/→ = step a beat):

```sh
node render.mjs serve
```

then open http://localhost:5270/
