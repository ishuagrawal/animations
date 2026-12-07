![Two Clawds drive a gold key and a cyan key into a lock with two keyholes, below a caged little star](preview.png)

# Two Keys

A cipher serpent steals Pip, the little star that keeps the city lit, and locks Pip behind RSA-896. A 98-second neon
comic-book chase in which Clawd goes to get Pip back, and needs two primes to do it.

## Model

- **Model:** Claude Sonnet 5.5 (`claude-sonnet-5-5`) in Claude Code.
- **Equivalent API cost:** about $31 for all three cuts (session token usage × current API pricing).

## Generate the video

Prerequisites: macOS with a GPU, Google Chrome (set `CHROME` to use another path), Node ≥ 22 and `ffmpeg`, plus
GarageBand with its Apple Loops (Hip Hop, Electro House, Chillwave, Disco Funk and Drummer packs) and iMovie, whose
loops and sound effects make up the soundtrack. Fonts, Three.js and the headless driver come from `npm install`; the
picture is generated entirely from the source.

```bash
cd projects/prime-suspect
npm install
npm run build
```

This writes `out/prime-suspect.mp4` (1920×1080, 24 fps, with sound). To scrub through it in a browser instead, run
`npm run audio` once, then `npm run preview` and open http://localhost:4112.
