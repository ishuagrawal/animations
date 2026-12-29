![The finished kitchen-line poster of how an LLM writes a reply](banner.jpg)

# LLM Reply Infographic

A living infographic: one hand-inked kitchen-line poster that animates how an LLM writes a reply. Your order is
chopped into tokens, cooked through the layers, scored and spun, and plated one token per lap until the bell rings.
The flow started as a statechart drawn with the [statechart skill](https://github.com/cursor/plugins/tree/main/pstack/skills/statechart).

**Watch:** [YouTube](https://youtu.be/J1DBkzNcqQc)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code on the web |
| **Reasoning effort** | not recorded |
| **Estimated API cost** | not available |
| **Tokens** | not available (built in a cloud session whose transcript isn't stored locally) |
| **Finished** | Oct 31, 2026 |

## View it

Requires Node 22+. From this folder:

```bash
npm install
```

```bash
npm run serve
```

Open http://localhost:4113/projects/llm-reply-infographic/ (port 4113) and click "start cooking" (sound is synthesized in
the browser). It plays once and ends on the finished poster; `?static` shows the poster, `?t=17.5` freezes on one moment.

To render an MP4 preview (needs `ffmpeg` and the preinstalled Playwright + Chromium):

```bash
npm run record
```

Writes `out/llm-reply-infographic.mp4` with the soundtrack. `npm run still -- 17.5` saves `stills/t-17.5.png`.
