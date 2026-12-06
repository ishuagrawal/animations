![Clawd dives past a WANTED billboard asking who cracked RSA](preview.png)

# Prime Suspect

The internet says an AI cracked RSA-2048, and Clawd is the prime suspect. A 68-second neon comic-book run through what
really happened with encryption and live security holes, as of December 6, 2026.

## Model

- **Model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`) in Claude Code.
- **Equivalent API cost:** about $9 (session token usage × current API pricing).

## Generate the video

Prerequisites: macOS with a GPU, Google Chrome (set `CHROME` to use another path), Node ≥ 22 and `ffmpeg`. Fonts,
Three.js and the headless driver come from `npm install`; picture and sound are generated entirely from the source.

```bash
cd projects/prime-suspect
npm install
npm run build
```

This writes `out/prime-suspect.mp4` (1920×1080, 24 fps, with sound). To scrub through it in a browser instead, run
`npm run audio` once, then `npm run preview` and open http://localhost:4112.
