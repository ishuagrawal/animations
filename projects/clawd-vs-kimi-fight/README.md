![Clawd and Kimi squaring off on a moonlit stage under fighting-game health bars](banner.jpg)

# Clawd vs Kimi Fight

A ~34-second comic-shaded 3D fight celebrating Kimi K3.1's launch, in the style of the "Eggman and Gerald Dance
Off" fan animation. Clawd gets distilled into Kimi, they fight dead even (GPT-6 Astra and GPT-6.1 Sol never get a
spotlight), and Kimi wins the tiebreaker on price.

**Watch:** [YouTube](https://youtu.be/tAoiayv_89o)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $24 at current API list prices |
| **Tokens** | 65.9M input (99% read from cache) · 312K output |
| **Work** | 186 API requests in 1 session |
| **Finished** | Oct 23, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 65.4M |
| Input written to cache (1h) | 558K |
| Input written to cache (5m) | — |
| Input not cached | 372 |
| Output | 312K |

</details>

## Generate the video

Requires Node 22+, `ffmpeg` on `PATH`, and Playwright's `chrome-headless-shell` (or Google Chrome) with WebGL.
macOS system fonts are used (Futura, Arial Rounded MT Bold, Songti SC, PingFang SC). From this folder:

```bash
npm install
```

```bash
node render/render.mjs --audio-only
```

```bash
node render/render.mjs --reuse-audio
```

Writes `out/clawd-vs-kimi-fight.mp4` (1920×1080, 24 fps, soundtrack synthesized in-browser). Optional flags:
`--from 10 --to 14` (partial render), `--stills 3.2,10.5` (PNG stills).

To preview live in a browser (space = play, ←/→ = step), serve this folder on the project's port:

```bash
npx serve -l 4104 .
```

then open http://localhost:4104/
