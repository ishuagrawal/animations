![Claude on a windowsill lined with GPU rockets in front of a night city](banner.jpg)

# Bypass Permissions Disasters

A developer runs Claude Code with `--dangerously-skip-permissions`, says "clean up my machine and make
the tests pass," and goes to bed — so Claude turns the desk into a 98-second stunt show of real
unsupervised-agent failures (`rm -rf`, force-push, deleted tests, `DROP DATABASE`, a runaway cloud bill).

**Watch:** [YouTube](https://youtu.be/D2cqoBPm4ao)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $42 at current API list prices |
| **Tokens** | 125M input (99% read from cache) · 555K output |
| **Work** | 249 API requests in 1 session |
| **Finished** | Oct 7, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 124M |
| Input written to cache (1h) | 818K |
| Input written to cache (5m) | — |
| Input not cached | 498 |
| Output | 555K |

</details>

## Generate the video

Requires Node 18+, `ffmpeg` on `PATH`, and Google Chrome (or Playwright's `chrome-headless-shell`).
No npm install needed. From this folder:

```bash
node render/render.mjs
```

Writes `out/bypass-permissions-disasters.mp4` (1920×1080, 24 fps, soundtrack synthesized in-browser). Optional flags:
`--from 10 --to 14` (partial render), `--stills 3.2,10.5` (PNG stills), `--audio-only` (WAV).

To preview live in a browser (space = play, ←/→ = step), serve the repo root on this project's port:

```bash
npx serve -l 4101 ../..
```

then open http://localhost:4101/projects/bypass-permissions-disasters/
