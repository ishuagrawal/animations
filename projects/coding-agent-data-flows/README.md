![How long each coding agent keeps saved conversations, from 30 days to 5 years](banner.jpg)

# Coding Agent Data Flows

A developer asks a coding agent to fix one bug. The film follows everything a coding agent, open or closed source, can send
along the way: before the prompt, with it, during the work, with the answer, and afterward.

**Watch:** [YouTube](https://youtu.be/0sFb45RL-So)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), plus Claude Haiku 5.5 (`claude-haiku-5-5`) for 5 requests, in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $327 at current API list prices |
| **Tokens** | 725M input (98% read from cache) · 4.6M output |
| **Work** | 2,096 API requests in 1 session + 26 subagents |
| **Also used** | narration script drafted by Gemini 4 Neon (Extra High) in Antigravity, then fact-checked; voice by ElevenLabs (`eleven_v4`, voice "Jennica") |
| **Finished** | Nov 26, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 708M |
| Input written to cache (1h) | 4.2M |
| Input written to cache (5m) | 12.4M |
| Input not cached | 4.7K |
| Output | 4.6M |

</details>

## Generate the video

Prerequisites: Node ≥ 22, `ffmpeg`, Playwright's `chrome-headless-shell` (or Google Chrome), Python 3 with `numpy` and
`scipy`. Text uses SF Pro Rounded and SF Mono.

1. Narration: download the original 35 clips (one mp3 per line of `audio/voice.json`) from the
   [narration release](https://github.com/ishuagrawal/animations/releases/tag/coding-agent-data-flows-narration) into
   `out/vo/`. The `VO` map in `src/timeline.js` and the subtitle timings in `src/vo_words.js` already match them.

```bash
cd projects/coding-agent-data-flows
curl -LO https://github.com/ishuagrawal/animations/releases/download/coding-agent-data-flows-narration/coding-agent-data-flows-narration.zip
mkdir -p out && unzip -o coding-agent-data-flows-narration.zip -d out && rm coding-agent-data-flows-narration.zip
```

   To record new narration instead: generate each line with ElevenLabs (that voice and model) as
   `out/vo/<line id>.mp3`, paste the `VO` map printed by `python3 audio/score.py measure out/vo` into
   `src/timeline.js`, transcribe each line with ElevenLabs Scribe (`eleven_scribe_v1`) into
   `out/scribe/<line id>.json`, then rebuild the subtitle timings:

```bash
node audio/say.mjs > out/say.json
python3 audio/scribe_words.py out/scribe out/vo out/say.json > out/vo_words.js && mv out/vo_words.js src/vo_words.js
```

2. The score (composed in code to the cue sheet) and the mix (narration, effects, ducked music):

```bash
node audio/cues.mjs > out/cues-audio.json
python3 audio/compose.py out/cues-audio.json out/music.wav
python3 audio/score.py mix out/cues-audio.json out/vo out/coding-agent-data-flows.wav --music out/music.wav
ffmpeg -i out/coding-agent-data-flows.wav -af loudnorm=I=-16:TP=-1.5:LRA=11 -ar 48000 out/coding-agent-data-flows-norm.wav
```

3. Picture, then both together:

```bash
node render/render.mjs --samples 6 --name coding-agent-data-flows
ffmpeg -i out/coding-agent-data-flows.mp4 -i out/coding-agent-data-flows-norm.wav -map 0:v -map 1:a -c:v copy -c:a aac -b:a 256k -shortest out/coding-agent-data-flows-final.mp4
```

Other commands: `node render/render.mjs --act vault --from 70 --to 76` renders part of one act to `out/preview.mp4`;
`node render/render.mjs --stills 12,40,90 --sheet check` makes a contact sheet. Preview with a player:
`npx serve -l 4110 .` and open http://localhost:4110.
