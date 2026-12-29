# animations

Monorepo of animation projects (JS/WebGL, Blender and other code-generated films).

## Layout

- Each project lives in `projects/<name>/` and is self-contained apart from `refs/`.
- `refs/` holds shared reference assets. Reference them by relative path instead of copying them.
- Name projects plainly after what the video shows or explains (`rsa-factoring-chase`, `world-cultures-tapestry`),
  not with an artistic title. The same name is used for the folder, the branch, the worktree and the README title.

## One worktree per animation

Every new animation starts in its own git worktree and branch, so sessions on different projects can run at the
same time without interfering:

- Branch `project/<name>`, worktree at `../animations-worktrees/<name>`. Before starting, check `git worktree list`;
  if the project's worktree exists, work there instead of creating a new one.
- One session per project at a time. A new session on an existing project reuses its worktree and resumes the
  previous work: read `projects/<name>/HANDOFF.md`, `git log` and `git status` first.
- Keep `projects/<name>/HANDOFF.md` current (status, what's done, next steps, open decisions, gotchas). Update it at
  milestones and before ending a session. It is gitignored and lives only in the worktree.
- Each project has its own deps (`package.json`/`node_modules`, venv), its own output and temp dirs, and a dev-server
  port unique to the project. Never install global deps or write outside the project folder (other than reading
  `refs/`).

## Commits

- Commit automatically on the project branch as soon as the animation is created (its first full render), and again
  after each later revision. Do not wait to be asked.
- Commit only what is needed to rebuild the video: source code, the project's `README.md` and its `banner.jpg`.
  Never commit intermediate or build output (`out/`, stills, caches, temp files, `node_modules`), renders, audio or
  other media, or context/session files (`HANDOFF.md`, notes, `.claude/`). `.gitignore` enforces most of this; still
  run `git status` and review the staged files before every commit.
- Never push, and never merge into `main`. The user does both.

## README

Every project's `README.md` follows the template below exactly: same sections, same order, same Model table rows
and labels. Nothing else goes in it.

1. **Banner**, at the very top. Ideally the full-resolution video, but GitHub only plays videos the user uploads as
   attachments, so use a full-resolution frame of the final render: `banner.jpg` at the film's own resolution
   (usually 1920×1080), high-quality JPEG (`ffmpeg -ss <t> -i out/<name>.mp4 -frames:v 1 -q:v 2 banner.jpg`). Pick a
   frame that shows what the film is about, and describe it in the alt text.
2. **Title**: the project name in words.
3. **Premise**: 1–2 lines on what the video is about.
4. **Watch**: one line linking the film on YouTube, `**Watch:** [YouTube](https://youtu.be/<id>)`. Films go up as
   **Unlisted**, never Private (the link would be dead for readers) or Public. Leave the line out until the film is
   uploaded, then add it and commit.
5. **Model**: the six-row table, then the collapsed token breakdown (rules below).
6. **Generate the video**: prerequisites and the exact commands (the preview port is optional).

### Template

````markdown
![<what the banner frame shows>](banner.jpg)

# <Project Name In Words>

<1–2 lines: what the video is about.>

**Watch:** [YouTube](https://youtu.be/<id>)

## Model

| | |
| --- | --- |
| **Model** | Claude Opus 5.5 (`claude-opus-5-5`), in Claude Code |
| **Reasoning effort** | `xhigh` |
| **Estimated API cost** | ≈ $120 at current API list prices |
| **Tokens** | 166M input (94% read from cache) · 1.8M output |
| **Work** | 422 API requests in 1 session + 6 subagents |
| **Finished** | Nov 24, 2026 |

<details>
<summary>Token breakdown</summary>

| Tokens | Count |
| --- | ---: |
| Input read from cache | 156M |
| Input written to cache (1h) | 1.9M |
| Input written to cache (5m) | 7.5M |
| Input not cached | 986 |
| Output | 1.8M |

</details>

## Generate the video

Requires <prerequisites>. From this folder:

```bash
<exact command>
```

Writes `out/<name>.mp4` (<resolution, fps, length>).
````

### Model table rules

- **Model**: every model used, with its id, and where it ran (`in Claude Code`, `in Claude Code on the web`, plus
  `with the <name> skill` if one was used). A model used for only part of the work comes after the main one:
  "Claude Sonnet 5.5 (`claude-sonnet-5-5`), plus Claude Haiku 5.5 (`claude-haiku-5-5`) for 8 requests, in Claude
  Code".
- **Reasoning effort**: the effort the session ran at, in backticks.
- **Estimated API cost**: `≈ $N at current API list prices`, rounded to whole dollars. Price each model's tokens
  at its own current API list rates, with cache reads, 5-minute cache writes and 1-hour cache writes each at their
  own rate.
- **Tokens**: `N input (P% read from cache) · N output`. Input is uncached + cache-written + cache-read tokens
  together; P is the cache-read share of that.
- **Work**: `N API requests in N session(s) + N subagent(s)` (drop `+ N subagents` when there were none).
- **Finished**: the one date the film was finished (its final render), as `Nov 24, 2026`.
- **Token breakdown**: always these five rows in this order; `—` for zero.
- Numbers: `M` with one decimal below 100M (`1.9M`), none above (`156M`); `K` the same way; plain digits below
  1,000.
- Counts cover every session that built the project, subagents included. Take them from the session transcripts
  (`~/.claude/projects/<session folder>/<session id>.jsonl` and `<session id>/subagents/*.jsonl`): sum
  `message.usage` over assistant messages, counting each `message.id` once. The effort is recorded as `effort` in
  the transcript's request records.
- If the numbers can't be measured (for example, a cloud session whose transcript isn't stored locally), keep the
  Model and Reasoning effort rows, write `not available` (with the reason) for Estimated API cost and Tokens, and
  leave out Work and the breakdown; keep the Finished row.

## Root README

The root `README.md` lists every project in one table, oldest first by its **Finished** date (ties by name). Each row has
the project's `banner.jpg` as a 320px-wide thumbnail linking to the project, then the project name in bold, a one-line
description and the Finished date in `<sub>`. When adding a project, insert its row in date order; don't append it at
the end.

