![Claude next to the /video-by-reference skill name and a reference video](banner.jpg)

# Video-by-Reference Explainer

A cute, ~60-second flat-2D explainer (in the style of Yum Yum Videos' explainer reel) showing how the
`video-by-reference` skill works: hand Claude a video you love, and it studies every frame, keeps the
style, invents a new story, animates it in code, scores it, and hands back a brand-new film.

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`) in Claude Code; Claude Haiku 5.5 (`claude-haiku-5-5`) for 9 requests |
| **Reasoning effort** | `xhigh` |
| **Sessions** | 1 session + 1 subagent |
| **API requests** | 208 |
| **Output tokens** | 310.9K |
| **Cache reads** | 79.7M |
| **Cache writes (1h)** | 607.1K |
| **Cache writes (5m)** | 154.6K |
| **Uncached input** | 416 |
| **Estimated API cost** | ≈ $27 |

Costs are the tokens above × current API list prices for each model.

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
