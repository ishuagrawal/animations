![Looking straight down on a white toilet in a sunlit, blue-tiled bathroom, the first frame before the drop](banner.jpg)

# Toilet Flush POV

What it is like to be flushed: one unbroken point-of-view ride from the toilet bowl down the house drain, through a
brick sewer and a treatment works, and out onto an estuary at sunrise.

**Watch:** [YouTube](https://youtu.be/JvKoSQYZIMk)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.6 (`claude-opus-5-6`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $406 at current API list prices |
| **Tokens** | 564M input (92% read from cache) · 3.6M output |
| **Work** | 1,769 API requests in 2 sessions + 35 subagents |
| **Finished** | Dec 29, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 520M |
| Input written to cache (1h) | 2.7M |
| Input written to cache (5m) | 41.5M |
| Input not cached | 3.8K |
| Output | 3.6M |

</details>

## Generate the video

Requires an Apple silicon Mac (Metal), Blender 5.1 at `/Applications/Blender.app`, the Xcode command line tools
(`clang++`), `ffmpeg` and [`uv`](https://docs.astral.sh/uv/) on `PATH`, and about 30 GB of free disk space. No input
images or sound files: models, textures, water, sky, music and effects are all made by the code. From this folder:

```bash
uv venv -p 3.12 .venv && uv pip install -p .venv/bin/python -r requirements.txt
```

```bash
./simulate.sh
```

Compiles the water solver and runs every simulation, the sky and the shore into `cache/`.

```bash
./render.sh
```

Renders the frames into `out/frames/` (several hours on an M5 Pro), builds the soundtrack and writes
`out/toilet-flush-pov.mp4` (1920×1080, 24 fps, 84.5 s, H.264 + AAC). Finished simulations and frames are kept, so both
scripts can be stopped and run again.

For a small, quick version to judge the motion (`out/preview.mp4`):

```bash
./render.sh preview
```
