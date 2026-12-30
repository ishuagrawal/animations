![A small doughnut-shaped fabric speaker with a thin line of light around its top, on a wooden table in low morning sun, between a set of keys and a mug](banner.jpg)

# OpenAI Device Concept Reveal

An unofficial launch film for the doughnut-shaped home device OpenAI is rumored to be making, here called Dot: a slow
reveal in the dark, then one day of helping around a house. Not affiliated with OpenAI.

**Watch:** [YouTube](https://youtu.be/RzUEcNSRlBs)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.6 (`claude-opus-5-6`), plus Claude Haiku 5.5 (`claude-haiku-5-5`) for 21 requests, in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $817 at current API list prices |
| **Tokens** | 1,280M input (94% read from cache) · 7.8M output |
| **Work** | 3,719 API requests in 5 sessions + 117 subagents |
| **Finished** | Dec 30, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 1,202M |
| Input written to cache (1h) | 11.6M |
| Input written to cache (5m) | 66.1M |
| Input not cached | 7.9K |
| Output | 7.8M |

</details>

## Generate the video

Requires an Apple silicon Mac (Metal), Blender 5.1 at `/Applications/Blender.app`, `ffmpeg` and
[`uv`](https://docs.astral.sh/uv/) on `PATH`, the Steinway Grand Piano sampler instrument that comes with Logic Pro, and
about 10 GB of free disk space. All models, textures, cloth and light are made by the code.

The voices, the music and the room sounds were recorded with ElevenLabs and are not in this repository. Put them in
`media/` as 48 kHz WAV files: `voice/<line id>.wav` for the 24 lines in `audio/voice.json` (the words are in `lines.py`),
`score.wav` (120 bpm, D major), `song.wav` (disco), and `fx/<name>.wav` for every name that `audio/mix.py` plays.

From this folder:

```bash
uv venv -p 3.12 .venv && uv pip install -p .venv/bin/python -r requirements.txt
```

```bash
./render.sh
```

Runs the cloth simulations into `cache/`, mixes the sound, renders the frames into `out/frames/` (about 8 hours on an M5
Pro) and writes `out/openai-device-concept-reveal.mp4` (1920×1080, 24 fps, 132.8 s, H.264 + AAC, with subtitles).
Finished simulations and frames are kept, so it can be stopped and run again. If graphics memory runs short, single
objects can turn black for some frames: delete those frames and run it again.

For a small, quick version to judge the cut and the motion (`out/preview.mp4`):

```bash
./render.sh preview
```
