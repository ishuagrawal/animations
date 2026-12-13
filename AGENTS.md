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

Each project's `README.md` contains only:

1. **Banner**, at the very top. Ideally the full-resolution video. GitHub only plays videos uploaded as attachments,
   which the user has to do, so the default is a full-resolution frame from the final render: `banner.jpg`, the
   film's own resolution (usually 1920×1080), JPEG at high quality (`ffmpeg -ss <t> -i out/<name>.mp4 -frames:v 1
   -q:v 2 banner.jpg`). Pick a frame that shows what the film is about.
2. **Title**: the project name in words.
3. **Premise**: 1–2 lines on what the video is about.
4. **Model** section, laid out like this (copy an existing README):
   - A two-column table with five rows:
     - **Model**: every model used and its id (for example `claude-opus-5-5`), and where (Claude Code, Claude Code
       on the web, plus any skill). Models used for only a few requests go after "plus … for N requests".
     - **Reasoning effort**: the effort the session ran at.
     - **Estimated API cost**: "≈ $N at current API list prices": tokens × each model's prices, with cache reads,
       5-minute and 1-hour cache writes each at their own rate.
     - **Tokens**: "N input (P% read from cache) · N output", where input counts uncached, cache-written and
       cache-read tokens together.
     - **Work**: "N API requests in N sessions + N subagents".
   - Under it, a collapsed `<details>` block, "Token breakdown", with a table of counts for: input read from cache,
     input written to cache (1h), input written to cache (5m), input not cached, and output.
   - Counts cover all sessions that built the project, subagents included.

   Take the numbers from the session transcripts (`~/.claude/projects/<session folder>/<session id>.jsonl` and
   `<session id>/subagents/*.jsonl`): sum `message.usage` over assistant messages, counting each `message.id` once.
   The effort is recorded as `effort` in the transcript's request records.
5. **Instructions to generate the video**: prerequisites and the exact commands (the preview port is optional).
