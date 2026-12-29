![Claude fights the ink dragon on the festival stage with a brush stroke of red](banner.jpg)

# Papercraft Ink Dragon Fight

A drop of ink falls on a storybook and soaks through into the paper town inside it. Clawd, painting lanterns for the
festival, fights the Sumi-e dragon it becomes with a brush and four pots of colour, and wins by being exactly the
shape of a seal. A papercraft storybook-RPG look inspired by *Paper Mario: The Thousand-Year Door* (~1:38).

**Watch:** [YouTube](https://youtu.be/Hpk3tZub3_k)

## Model

| | |
| --- | --- |
| **Model** | Claude Fable 5.2 (`claude-fable-5-2`), in Claude Code with the `video-by-reference` skill |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $114 at current API list prices |
| **Tokens** | 167M input (98% read from cache) · 790K output |
| **Work** | 286 API requests in 1 session |
| **Finished** | Nov 10, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 164M |
| Input written to cache (1h) | 3.1M |
| Input written to cache (5m) | — |
| Input not cached | 644 |
| Output | 790K |

</details>

## Generate the video

Requires macOS on Apple silicon (the renderer drives the Metal GPU), Node 22+, `ffmpeg` on `PATH`, and Playwright's
`chrome-headless-shell` (or Google Chrome). System fonts used: Marker Felt, Baskerville. From this folder:

```bash
npm install
```

```bash
node render/render.mjs --audio-only
```

```bash
node render/render.mjs --reuse-audio
```

Writes `out/papercraft-ink-dragon-fight.mp4` (1920×1080, 30 fps, soundtrack synthesized in-browser; about 12 minutes). Optional flags:
`--from 52 --to 66` (partial render to `out/preview.mp4`), `--stills 14.6,59,76.2 --still-scale 1` (PNG stills).

To preview live in a browser (space = play, ←/→ = step), serve this folder on the project's port:

```bash
npx serve -l 4108 .
```

then open http://localhost:4108/
