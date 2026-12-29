![Two hands hold up a tablet showing Claude's 70-star party, with confetti](banner.jpg)

# Skills 70 Stars Thank-You

A ~33-second thank-you for 70+ stars on [ishuagrawal/skills](https://github.com/ishuagrawal/skills) in the style of allkustom's
IKEA "Together" motion piece: the 70th star lands, and Claude throws a party that `video-by-reference` restyles with every reference it's handed.

**Watch:** [YouTube](https://youtu.be/AWIT3GD-c_E)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code on the web |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | ≈ $32 at current API list prices |
| **Tokens** | 101M input (99% read from cache) · 310K output |
| **Work** | 1 cloud session (numbers as that session reported them) |
| **Finished** | Oct 20, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 100M |
| Input written to cache (1h) | 640K |
| Input written to cache (5m) | — |
| Input not cached | 500 |
| Output | 310K |

</details>

## Generate the video

Requires Node 22+, `ffmpeg` on `PATH`, and Playwright's `chrome-headless-shell` (or Google Chrome). From this folder:

```bash
npm install
```

```bash
node render/render.mjs --audio-only
```

```bash
node render/render.mjs --reuse-audio
```

Writes `out/skills-70-stars-thank-you.mp4` (1920×1080, 24 fps, soundtrack synthesized in-browser). Optional flags:
`--from 8 --to 12` (partial render), `--stills 8.4,21.0` (PNG stills).

To preview live in a browser (space = play, ←/→ = step), serve the repo root on this project's port:

```bash
npx serve -l 4105 ../..
```

then open http://localhost:4105/projects/skills-70-stars-thank-you/
