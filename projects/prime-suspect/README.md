![A mountain-sized whale of light breaches a moonlit sea of clouds, with a tiny Clawd on its brow](preview.png)

# Prime Suspect

The internet says an AI cracked RSA-2048, and Clawd is the prime suspect. A 106-second neon comic-book night through
what really happened with encryption and live security holes, as of December 6, 2026.

## Model

- **Model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`) in Claude Code.
- **Equivalent API cost:** about $23 for both cuts (session token usage × current API pricing).

## Generate the video

Prerequisites: macOS with a GPU, Google Chrome (set `CHROME` to use another path), Node ≥ 22 and `ffmpeg`, plus
GarageBand with its Apple Loops (Hip Hop and Chillwave packs) and iMovie, whose loops and sound effects make up the
soundtrack. Fonts, Three.js and the headless driver come from `npm install`; the picture is generated entirely from
the source.

```bash
cd projects/prime-suspect
npm install
npm run build
```

This writes `out/prime-suspect.mp4` (1920×1080, 24 fps, with sound). To scrub through it in a browser instead, run
`npm run audio` once, then `npm run preview` and open http://localhost:4112.
