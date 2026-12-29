![The whole tapestry of nineteen cultures, joined by one red-gold thread](banner.jpg)

# World Cultures Tapestry

A red-gold thread runs through nineteen cultures, and every square it crosses is made in that people's own technique,
from papyrus, kente and batik to wampum, felt and sashiko. At the end the whole tapestry appears, with one square left to weave.

**Watch:** [YouTube](https://youtu.be/qQvSWZPfK-E)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $120 at current API list prices |
| **Tokens** | 166M input (94% read from cache) · 1.8M output |
| **Work** | 422 API requests in 1 session + 6 subagents |
| **Finished** | Nov 24, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 156M |
| Input written to cache (1h) | 1.9M |
| Input written to cache (5m) | 7.5M |
| Input not cached | 986 |
| Output | 1.8M |

</details>

## Generate the video

Requires macOS with Node 22+, `ffmpeg` on `PATH`, Playwright's `chrome-headless-shell` (or Google Chrome), `/usr/bin/python3`
with `numpy` and `scipy`, and the GarageBand / Logic sound library (sampled strings, horns, bass). From this folder:

```bash
node render/cues.mjs
```

```bash
/usr/bin/python3 src/audio/score.py
```

```bash
node render/render.mjs --jobs 2
```

Writes `out/world-cultures-tapestry.mp4` (1920×1080, 24 fps). `--h 2160 --jobs 1` renders 4K (checked as stills only), `--from 20 --to 25` a part,
`--stills 20,33` single frames, and `--panel japan --t 4 --view full` one square of the tapestry.

To preview live (space = play, ←/→ = step):

```bash
npx serve -l 4109 .
```

then open http://localhost:4109/
