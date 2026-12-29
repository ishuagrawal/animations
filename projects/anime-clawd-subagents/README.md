![Three mini Clawds pop out of the laptop screen under "spawning helpers…" while Clawd smiles beside the keyboard](banner.jpg)

# Anime Clawd Subagents

On a hot summer evening on a balcony, Clawd finishes work and spawns three mini Clawds (subagents) out of the laptop,
and together they make a rainbow kakigōri (Japanese shaved ice) and watch the first fireworks. A 69-second anime short
(*Clawd's Kakigōri*), made entirely in code: Three.js for the picture, plain-JS DSP for the sound.

**Watch:** [YouTube](https://youtu.be/Z4k8Fz88lcA)

## Model

| | |
| --- | --- |
| **Model** | not recorded |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | not available |
| **Tokens** | not available (built in an October–November 2026 session whose transcript is no longer stored on this Mac) |
| **Finished** | Oct 6, 2026 |

## Generate the video

Requires Node 18 or later, npm, Google Chrome (driven headless through Playwright; tested on macOS with Metal), and
FFmpeg with libx264 and AAC encoding. Everything is modelled and synthesized at runtime: no images, fonts or sound
samples. From this folder:

```sh
npm ci
node render.mjs all
```

Writes `kani-kakigori.mp4` (1920×1080, 24 fps, 69 s) in this folder, with the intermediate `out/audio.wav` and
`out/video.mp4`. `node audio.mjs` renders only the sound to `out/audio.wav`.

Interactive player at http://localhost:5290 (space pauses, R restarts, ← → step a shot):

```sh
node render.mjs serve
```

Single 1080p frames go to `out/stills/` (`S<n>` is the middle of shot `n` in `src/timeline.js`, or give seconds):

```sh
node render.mjs still S13 spawn
```
