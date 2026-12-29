![Clawd caught on an alley clothesline beside a fire escape at dusk, halftone-shaded under a comic "SNAG!"](banner.jpg)

# Clawd City One Take

A 34-second Spider-Verse-style short made entirely in code (Three.js and Web Audio): a pigeon steals Clawd's pizza on
a Queens rooftop, and one continuous camera move follows the chase around a single city corner, every hit on the beat.

**Watch:** [YouTube](https://youtu.be/f7GmDzdY70M)

## Model

| | |
| --- | --- |
| **Model** | not recorded |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | not available |
| **Tokens** | not available (built in an October–November 2026 session whose transcript is no longer stored on this Mac) |
| **Finished** | Sep 30, 2026 |

## Generate the video

Requires Node 20 or later, npm, a desktop browser with WebGL 2 (made in Google Chrome) and FFmpeg with libx264 and
AAC encoding on `PATH`. No input images or sound files: the city, characters, score and foley are generated at
runtime, and the fonts come from npm. From this folder:

```sh
npm ci
node server.mjs
```

Open http://localhost:5230/ (space = play/pause, R = restart, ←/→ = step a beat), wait until the play button appears,
and in the browser's developer console run:

```js
__cv.exportAll()
```

It writes the score to `out/audio.wav` and streams 816 frames through the server into `out/video.mp4`
(1920×1080, 24 fps, 34 s); `__cv.job` shows progress until its `state` is `done`. Then mux:

```sh
ffmpeg -i out/video.mp4 -i out/audio.wav -c:v copy -c:a aac -b:a 256k -shortest clawd-city-one-take.mp4
```

One 1080p still at a beat (add `?noscore` to the URL to skip writing the score while reviewing):

```js
__cv.shot(16.3, 'snag', 1)   // out/review/snag.png
```
