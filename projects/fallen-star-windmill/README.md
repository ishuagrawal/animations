![Claude high above the cloud sea at night, holding the little star before letting it go](banner.jpg)

# Fallen Star Windmill

Claude lives alone on a windmill above the clouds, and its only friend is a constellation shaped like itself. One
night the constellation's eye falls. Claude saves the tiny star, then rides a windmill sail into the sky to give it
back. A wordless one-minute 3D short in the painterly style of *The Wild Robot*.

**Watch:** [YouTube](https://youtu.be/mDG0z5cJqZY)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $303 at current API list prices |
| **Tokens** | 1,077M input (99% read from cache) · 1.0M output |
| **Work** | 2,493 API requests in part of a session shared with `wildfire-regrowth` + 9 subagents |
| **Finished** | Oct 8, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 1,064M |
| Input written to cache (1h) | 1.9M |
| Input written to cache (5m) | 10.8M |
| Input not cached | 5.1K |
| Output | 1.0M |

</details>

## Generate the video

Prerequisites (macOS):
- Blender 5.1 at `/Applications/Blender.app` (EEVEE renders headless; Metal GPU recommended)
- `ffmpeg` on `PATH`
- `python3` with `numpy`, `scipy` and `Pillow` (the audio uses the macOS system `/usr/bin/python3`)
- GarageBand / Logic sound library installed (`/Library/Application Support/Logic` and
  `/Library/Application Support/GarageBand`) for the sampled piano and strings

From this folder:

```bash
python3 src/render_all.py
```

Renders all 19 shots into `out/frames/` (about 1.5 h at the default 24 samples on an M5 Pro; brush textures are
generated into `cache/` on first run). Re-running skips finished shots.

```bash
/usr/bin/python3 src/audio/render_all.py
```

Builds the score, foley and mix into `out/audio/soundtrack.wav`.

```bash
python3 src/assemble.py
```

Writes `out/fallen-star-windmill.mp4` (1920×1080, 24 fps, 2.35:1 letterbox, H.264 + AAC) with the end title.

Single shots, previews and animatics: `/Applications/Blender.app/Contents/MacOS/Blender -b --python
src/render_shot.py -- SH08 [--preview --stills 1.0,3.0] [--anim]`.
