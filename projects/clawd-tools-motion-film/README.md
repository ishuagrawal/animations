![Three white cards labelled Docs, Slides and Design on a pale sweep](banner.jpg)

# Clawd Tools Motion Film

*Wonderful Claude*: a 58-second motion film about everything Claude does, in the manner of Apple's 2019 "Wonderful
tools" opener: one object on a pale sweep, no cuts, each thing becoming the next, from a chat box to the Claude mark.

**Watch:** [YouTube](https://youtu.be/1VvmhMLzqMA)

## Model

| | |
| --- | --- |
| **Model** | not recorded |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | not available |
| **Tokens** | not available (built in an October–November 2026 session whose transcript is no longer stored on this Mac) |
| **Finished** | Oct 5, 2026 |

## Generate the video

Requires Node 22 or later, npm, and `ffmpeg` with libx264 and AAC on `PATH`. No browser: frames are drawn with
`@napi-rs/canvas` and the score is synthesized sample by sample. The typefaces are read in place from the installed
Claude desktop app (`/Applications/Claude.app/Contents/Resources/fonts`, Anthropic Sans and Serif) and are not part of
this folder; without the app, or for Anthropic Mono (which current versions of the app no longer ship), the film
falls back to a system face. From this folder:

```bash
npm ci
node render.mjs all
```

Writes `wonderful-claude.mp4` in this folder (1920×1080, 30 fps, 58 s, stereo; about 90 s to render), with the
intermediate `out/video.mp4` and `out/audio.wav`.

Single frames and checks: `node render.mjs still 12.4` writes `out/stills/`, `node render.mjs sheet hello@0.5 reply@1
h20` writes `out/sheet.png`, and `node render.mjs scenes` lists the scene timings. Times are seconds, half-bars
(`h4`) or a scene name plus seconds into it (`reply@0.5`).
