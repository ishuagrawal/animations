![Claude next to the /video-by-reference skill name and a reference video](banner.jpg)

# Video-by-Reference Explainer

A cute, ~60-second flat-2D explainer (in the style of Yum Yum Videos' explainer reel) showing how the
`video-by-reference` skill works: hand Claude a video you love, and it studies every frame, keeps the
style, invents a new story, animates it in code, scores it, and hands back a brand-new film.

**Watch:** [YouTube](https://youtu.be/Ek2OfK134bM)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), plus Claude Haiku 5.5 (`claude-haiku-5-5`) for 9 requests, in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $27 at current API list prices |
| **Tokens** | 80.5M input (99% read from cache) · 311K output |
| **Work** | 208 API requests in 1 session + 1 subagent |
| **Finished** | Oct 8, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 79.7M |
| Input written to cache (1h) | 607K |
| Input written to cache (5m) | 155K |
| Input not cached | 416 |
| Output | 311K |

</details>

## Generate the video

Requires Node 22+, `ffmpeg` on `PATH`, and Playwright's `chrome-headless-shell` (or Google Chrome).
No npm install needed. From this folder:

```bash
node render/render.mjs --audio-only
```

```bash
node render/render.mjs --reuse-audio
```

Writes `out/video-by-reference-explainer.mp4` (1920×1080, 30 fps, soundtrack synthesized in-browser).
Optional flags: `--from 10 --to 14` (partial render), `--stills 3.2,10.5` (PNG stills).

To preview live in a browser (space = play, ←/→ = step), serve the repo root on this project's port:

```bash
npx serve -l 4103 ../..
```

then open http://localhost:4103/projects/video-by-reference-explainer/
