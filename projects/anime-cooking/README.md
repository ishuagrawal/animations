![The father ruffles his daughter's hair as they laugh at the noodle-shop counter over a bowl of ramen](banner.jpg)

# Anime Cooking

At the end of a rainy shift, a train conductor finds the lights still on in her father's noodle shop. A 68-second,
28-shot hand-drawn-style short (second cut of *Evening Local*), its kitchen rhythm inspired by
[Ellfie C's ramen montage](https://youtu.be/i5T6Fnbq34c) and its cel shadows by Studio Ghibli's *From Up on Poppy Hill*.

**Watch:** [YouTube](https://youtu.be/uZUAjL9wUDk)

## Model

| | |
| --- | --- |
| **Model** | GPT-6.3 Astra (OpenAI) |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | ≈ $17 at current API list prices |
| **Tokens** | 24.5M input (99% read from cache) · 118K output |
| **Work** | the original film ($8.62) and a second revision ($8.46); request count not recorded |
| **Finished** | Dec 11, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 24.2M |
| Input written to cache (1h) | — |
| Input written to cache (5m) | — |
| Input not cached | 335K |
| Output | 118K |

</details>

## Generate the video

Requires Node 22 or later, npm, Python 3.9 or later, and FFmpeg with libx264 and AAC encoding. Everything is drawn
and synthesized at runtime: no input images, fonts or sound samples. From this folder:

```sh
npm ci
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
.venv/bin/python build.py --jobs 4
```

Writes `film/Evening-Local-II.mp4` (1920×1080, 24 fps, 68 s) and the synthesized stems and mix (48 kHz) to `sound/`.
`--preview` renders a 960×540, 12 fps timing draft; after a full render, `--keep-video` redoes only the audio and
`--keep-audio` reuses the mix.

Single drawings (a shot name from `src/timing.js` and seconds from that shot's first frame) go to `work/`:

```sh
WIDTH=1920 node render.cjs strainer:0.66 pour:0.79 lift:1.6 relief:2.0 together:1.1
```
