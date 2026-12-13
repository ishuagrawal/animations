![A wave of colour bursting out across the burnt valley from the summit](banner.jpg)

# Wildfire Regrowth

After a wildfire burns its valley, Claude finds the last glowing seed of its home tree and carries it up the mountain
through a storm, hail and a rockslide to plant it in the only patch of sun. A wordless one-minute 3D short in the
painterly style of *The Wild Robot*, reworked from `fallen-star-windmill`.

## Model

- **Model:** Claude Opus 5.5 (`claude-opus-5-5`) in Claude Code
- **Reasoning effort:** `xhigh`
- **Tokens:** 221.8K output, 710M cache-read, 1.9M cache-write (1h), 18.7M cache-write (5m) and 2.8K uncached input tokens over 1,405 API requests (the second part of the session that made `fallen-star-windmill`, and its 6 subagents)
- **Estimated API cost:** ≈ $255 (tokens × current API list prices)

## Generate the video

Prerequisites (macOS):
- Blender 5.1 at `/Applications/Blender.app` (EEVEE renders headless; Metal GPU recommended)
- `ffmpeg` on `PATH`
- `python3` with `numpy`, `scipy` and `Pillow` (the audio uses the macOS system `/usr/bin/python3`)
- GarageBand / Logic sound library installed (`/Library/Application Support/Logic` and
  `/Library/Application Support/GarageBand`) for the sampled instruments and voices

From this folder:

```bash
python3 src/render_all.py
```

Renders all 20 shots into `out/frames/` (brush textures are generated into `cache/` on first run). Re-running skips
finished shots.

```bash
/usr/bin/python3 src/audio/render_all.py
```

Builds the score, foley and mix into `out/audio/soundtrack.wav`.

```bash
python3 src/assemble.py
```

Writes `out/wildfire-regrowth.mp4` (1920×1080, 24 fps, 2.35:1 letterbox, H.264 + AAC) with the end title.

Single shots and stills: `/Applications/Blender.app/Contents/MacOS/Blender -b --python src/render_shot.py -- B18
[--preview] [--still 3.0] [--anim]`.
