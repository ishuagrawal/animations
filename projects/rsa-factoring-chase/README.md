![Claude drives a gold key into a lock with two keyholes](banner.jpg)

# RSA Factoring Chase

A cipher serpent steals Pip, the little star that keeps the city lit, and locks Pip behind RSA-896. A 98-second neon
comic-book chase in which Clawd goes to get Pip back, and needs two primes to do it.

**Watch:** [YouTube](https://youtu.be/GMofHmuMhMk)

## Model

| | |
| --- | --- |
| **Model** | Claude Sonnet 5.6 (routed from `claude-sonnet-5-5`), plus Claude Haiku 5.5 (`claude-haiku-5-5`) for 8 requests, in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $30 at current API list prices |
| **Tokens** | 133M input (98% read from cache) · 1.0M output |
| **Work** | 299 API requests in 1 session + 2 subagents |
| **Finished** | Dec 6, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 131M |
| Input written to cache (1h) | 1.9M |
| Input written to cache (5m) | 228K |
| Input not cached | 638 |
| Output | 1.0M |

</details>

## Generate the video

Prerequisites: macOS with a GPU, Google Chrome (set `CHROME` to use another path), Node ≥ 22 and `ffmpeg`, plus
GarageBand with its Apple Loops (Hip Hop, Electro House, Chillwave, Disco Funk and Drummer packs) and iMovie, whose
loops and sound effects make up the soundtrack. Fonts, Three.js and the headless driver come from `npm install`; the
picture is generated entirely from the source.

```bash
cd projects/rsa-factoring-chase
npm install
npm run build
```

This writes `out/rsa-factoring-chase.mp4` (1920×1080, 24 fps, with sound). To scrub through it in a browser instead, run
`npm run audio` once, then `npm run preview` and open http://localhost:4112.
