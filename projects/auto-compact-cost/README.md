![The U-shaped total-cost curve across auto-compact settings, with the sweet spot marked](banner.jpg)

# Auto-Compact Cost

One graph, ridden by Clawd: why every request costs more as the context grows, what each auto-compact costs, why total cost
forms a U across compaction settings, and how the bottom of that U moves with the kinds of requests you make.

**Watch:** [YouTube](https://youtu.be/uLSBPSwfPAc)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $93 at current API list prices |
| **Tokens** | 263M input (99% read from cache) · 937K output |
| **Work** | 474 API requests in 2 sessions |
| **Finished** | Dec 2, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 261M |
| Input written to cache (1h) | 2.7M |
| Input written to cache (5m) | — |
| Input not cached | 1.1K |
| Output | 937K |

</details>

## Generate the video

Prerequisites: Node ≥ 22, `ffmpeg`, Playwright's `chrome-headless-shell` (or Google Chrome). Text uses the system UI font
(SF Pro) and SF Mono.

```bash
cd projects/auto-compact-cost
node render/render.mjs
```

This writes `out/auto-compact-cost.mp4` (1920×1080, 60 fps, with sound synthesized in the page). Other commands:
`node render/render.mjs --stills 12,40,70 --sheet check` makes a contact sheet; `node render/render.mjs --from 20 --to 30`
renders part of the film to `out/preview.mp4`. Preview with a player: `npx serve -l 4111 ../..` and open
http://localhost:4111/projects/auto-compact-cost/.
