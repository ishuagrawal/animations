![Claude on the lake shore at sunset, its human mirrored upside down in the water](banner.jpg)

# Context Clear Lake

The lake is the screen between Claude and its human. Claude's world starts bare and blue, everything the human shares
paints colour into it, and then they type `/clear`. A wordless one-minute short in the painted-scenery style of the
anime landscapes in [this reference reel](https://www.youtube.com/watch?v=GpPUa7Red1M).

**Watch:** [YouTube](https://youtu.be/4PZoXSrdg-Y)

## Model

| | |
| --- | --- |
| **Model** | Claude Fable 5.2 (`claude-fable-5-2`), in Claude Code with the `video-by-reference` skill |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $35 at current API list prices |
| **Tokens** | 54.9M input (99% read from cache) · 371K output |
| **Work** | 134 API requests in 1 session |
| **Finished** | Nov 9, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 54.3M |
| Input written to cache (1h) | 611K |
| Input written to cache (5m) | — |
| Input not cached | 306 |
| Output | 371K |

</details>

## Generate the video

Requires Node 22+, `ffmpeg` on `PATH`, and Playwright's `chrome-headless-shell` (or Google Chrome). Everything is
drawn in code: the sky, clouds, aurora, ridges and water are WebGL2 shaders, the land and characters are Canvas 2D,
and the piano score and Foley are synthesized in the browser. From this folder:

```bash
node render/render.mjs --audio-only
```

```bash
node render/render.mjs --reuse-audio
```

Writes `out/context-clear-lake.mp4` (1920×1080, 24 fps, about 58 s; roughly 6 minutes on an Apple-silicon GPU). The
renderer uses the GPU through ANGLE/Metal; set `FILM_GPU=0` to fall back to software rendering (about 8× slower).
Optional flags: `--stills 3,26.5,33.5` (PNG stills), `--from 29 --to 37` (partial render), `--no-audio`.

To preview live (space = play, ←/→ = step), serve the repo root on this project's port:

```bash
npx serve -l 4107 ../..
```

then open http://localhost:4107/projects/context-clear-lake/
