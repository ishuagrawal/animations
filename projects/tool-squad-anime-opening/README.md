![The "Claude Code: The Tool Squad" title card on an anime sunburst](banner.jpg)

# Tool Squad Anime Opening

A faux 90s-anime TV opening: tiny Claude sets out across the codebase land with a squad of
tool-creatures (Read, WebFetch, Edit, Write, Bash), throws a prompt token that splits into
parallel subagents, and turns a stadium scoreboard from all-red to all-green.

**Watch:** [YouTube](https://youtu.be/ArxZCn2UvhU)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $22 at current API list prices |
| **Tokens** | 56.8M input (99% read from cache) · 329K output |
| **Work** | 161 API requests in 1 session |
| **Finished** | Oct 8, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 56.2M |
| Input written to cache (1h) | 557K |
| Input written to cache (5m) | — |
| Input not cached | 322 |
| Output | 329K |

</details>

## Generate the video

Requires Node 22+, `ffmpeg` on `PATH`, and Google Chrome (or Playwright's `chrome-headless-shell`).
No npm install needed. From this folder:

```bash
node render/render.mjs --audio-only
node render/render.mjs --reuse-audio
```

Writes `out/tool-squad-anime-opening.mp4` (1920×1080, 24 fps, soundtrack synthesized in-browser).
Optional: `--from 20 --to 26` (partial render), `--stills 3.2,10.5` (PNG stills).

To preview live (space = play, ←/→ = step), serve the repo root on this project's port:

```bash
npx serve -l 4102 ../..
```

then open http://localhost:4102/projects/tool-squad-anime-opening/
