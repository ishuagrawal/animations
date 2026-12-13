![Claude drives a gold key into a lock with two keyholes](banner.jpg)

# RSA Factoring Chase

A cipher serpent steals Pip, the little star that keeps the city lit, and locks Pip behind RSA-896. A 98-second neon
comic-book chase in which Clawd goes to get Pip back, and needs two primes to do it.

## Model

| | |
| --- | --- |
| **Model** | Claude Sonnet 5.6 (routed from Claude Sonnet 5.5, `claude-sonnet-5-5`) in Claude Code; Claude Haiku 5.5 (`claude-haiku-5-5`) for 8 requests |
| **Reasoning effort** | `xhigh` |
| **Sessions** | 1 session + 2 subagents |
| **API requests** | 299 |
| **Output tokens** | 1.0M |
| **Cache reads** | 131M |
| **Cache writes (1h)** | 1.9M |
| **Cache writes (5m)** | 228.1K |
| **Uncached input** | 638 |
| **Estimated API cost** | ≈ $30 |

Costs are the tokens above × current API list prices for each model.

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
