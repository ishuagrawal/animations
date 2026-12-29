![Comic-print title card: "A Day in the Life of Claude" lettered over a blue San Francisco apartment block at dawn](banner.jpg)

# Clawd Day in the Life

One day in Clawd's life in San Francisco, from the 7 AM alarm through breakfast, the Muni commute, 48,213 sessions
and a lab full of 2026 news gags, to sunset on the balcony: a 91-second Spider-Verse-style comic-print short
(Three.js + Web Audio). Fan-made parody; not affiliated with Anthropic.

**Watch:** [YouTube](https://youtu.be/1NSGkLRNF3s)

## Model

| | |
| --- | --- |
| **Model** | not recorded |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | not available |
| **Tokens** | not available (built in an October–November 2026 session whose transcript is no longer stored on this Mac) |
| **Finished** | Oct 2, 2026 |

## Generate the video

Requires Node 22 or later, npm, `ffmpeg` with libx264 and AAC on `PATH`, and Google Chrome (headless Chrome renders
the WebGL frames through `playwright-core`). Fonts come from npm (`@fontsource`); score and sound effects are
synthesized in the browser, so there are no other inputs. From this folder:

```bash
npm ci
node render.mjs all
```

Renders the audio and every frame and muxes `a-day-in-the-life-of-claude-spiderverse.mp4` in this folder
(1920×1080, 30 fps, 91 s), with the intermediate `out/video.mp4` and `out/audio.wav`.

Single frames and checks: `node render.mjs still 15.5 breakfast` writes `out/stills/breakfast.png` (1080p);
`node render.mjs sheet 12 30.5 61` writes a contact sheet of those times to `out/sheet.png`.

To watch it live in the interactive player:

```bash
node render.mjs serve
```

then open http://localhost:5260
