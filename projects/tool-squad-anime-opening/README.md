![The "Claude Code: The Tool Squad" title card on an anime sunburst](banner.jpg)

# Tool Squad Anime Opening

A faux 90s-anime TV opening: tiny Claude sets out across the codebase land with a squad of
tool-creatures (Read, WebFetch, Edit, Write, Bash), throws a prompt token that splits into
parallel subagents, and turns a stadium scoreboard from all-red to all-green.

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`) in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Sessions** | 1 session |
| **API requests** | 161 |
| **Output tokens** | 329.1K |
| **Cache reads** | 56.2M |
| **Cache writes (1h)** | 556.6K |
| **Cache writes (5m)** | — |
| **Uncached input** | 322 |
| **Estimated API cost** | ≈ $22 |

Costs are the tokens above × current API list prices for each model.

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
