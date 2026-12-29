![The rocket traces the glowing border of a T3 Wrapped share card, "The Orchestrator" with its year's stats, above "See you in 2027."](banner.jpg)

# T3 Wrapped Trailer

A 100-second trailer for T3 Wrapped, the year-in-review for T3 Code: a rocket lifts off from the T3 wordmark in city
lights and flies one continuous route through the Wrapped site's own chapters to a personality share card, cut to
"Neon Reverie" by Top-Flow.

**Watch:** [YouTube](https://youtu.be/oL1JuWHgeIA)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), plus Claude Sonnet 5.5 (`claude-sonnet-5-5`) for 6 requests, in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $144 at current API list prices |
| **Tokens** | 435M input (99% read from cache) · 1.6M output |
| **Work** | 905 API requests in 3 sessions + 3 subagents (an earlier version, made in another session, isn't counted) |
| **Finished** | Dec 9, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 431M |
| Input written to cache (1h) | 3.1M |
| Input written to cache (5m) | 466K |
| Input not cached | 2.0K |
| Output | 1.6M |

</details>

## Generate the video

Requires Python 3.9 or later, FFmpeg with libx264 and AAC encoding, and, to capture the site, Node 22 or later, npm,
pnpm and git. The film is composited from layers captured out of the real T3 Wrapped site, so these inputs are not in
the repo and have to be supplied:

- **The site**: a checkout of the T3 Wrapped repo (`github.com/ishuagrawal/t3-wrapped`), used at commit
  `315af7832a04e96dc136e2f4b7ca1ad8e56adc50`.
- **Tile icons**: `harness/icons.ts` (the demo projects' favicons as data URIs) is written by `harness/make-icons.py`
  from three photos placed in `harness/`: `face.png`, `subject.png` and `subject-mask.png`.
- **Music**: "Neon Reverie" by Top-Flow (`top-flow-neon-reverie-237942.mp3`), placed in `music/`.

Python setup, from this folder:

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
```

Capture the site (writes `dist/`, `dist-personas/`, `frames/`, `frames2/`, `frames3/` and `assets/`):

```sh
mkdir snapshot && git -C /path/to/t3-wrapped archive 315af7832a04e96dc136e2f4b7ca1ad8e56adc50 | tar -x -C snapshot
(cd snapshot && pnpm install)
ln -s snapshot/site/node_modules node_modules
.venv/bin/python harness/make-icons.py harness/subject.png harness/subject-mask.png
(cd snapshot/site && ./node_modules/.bin/vp build --config ../../harness/vite.config.mjs)
(cd snapshot/site && ./node_modules/.bin/vp build --config ../../harness/personas/config.mjs)
(cd capture && npm ci && npx playwright install chromium)
node capture/capture2.mjs
node capture/cards.mjs && cp -R frames/question frames/end frames2/
node capture/pieces.mjs
node capture/personas.mjs
node capture/texts.mjs
node capture/year6.mjs
.venv/bin/python render/launch_assets.py
.venv/bin/python render/type7.py && node capture/type7.mjs
.venv/bin/python render/make_assets.py
```

Then edit the music to the film's bars and render:

```sh
.venv/bin/python music/track8.py
.venv/bin/python render/v7.py
```

Writes `out/music8.wav` (48 kHz, −14 LUFS) and `out/t3-wrapped-trailer-v8.1.mp4` (1920×1080, 60 fps, 100 s, the music
muxed in). The first render also caches the globe's ground and city maps in `assets/v7/` and the rocket's flight in
`assets/v7/flight.npz`. `render/v7.py --at 30 88` writes stills to `out/stills7/`, and `--range 80 90` writes a section to
`out/section7.mp4`.
