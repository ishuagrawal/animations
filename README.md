# animations

Code-generated animated films, one folder per film. Each project's README has its banner, premise, the model and
tokens it took, and the commands to render it.

| Project | What it is |
| --- | --- |
| [auto-compact-cost](projects/auto-compact-cost/) | Why total cost forms a U across auto-compact settings |
| [bypass-permissions-disasters](projects/bypass-permissions-disasters/) | Real failures of an unsupervised agent in bypass-permissions mode |
| [claude-vs-kimi-fight](projects/claude-vs-kimi-fight/) | Comic-shaded 3D fight for Kimi K3.1's launch |
| [coding-agent-data-flows](projects/coding-agent-data-flows/) | Everything a coding agent can send while fixing one bug |
| [fallen-star-windmill](projects/fallen-star-windmill/) | Wordless 3D short: returning a fallen star to its constellation |
| [grok-design-posts-showcase](projects/grok-design-posts-showcase/) | Grok Bot skill that finds the top design posts on X |
| [llm-reply-infographic](projects/llm-reply-infographic/) | Animated kitchen-line poster of how an LLM writes a reply |
| [rsa-factoring-chase](projects/rsa-factoring-chase/) | Neon action chase to factor RSA-896 |
| [skills-70-stars-thank-you](projects/skills-70-stars-thank-you/) | Thank-you for 70 stars on the skills repo |
| [tool-squad-anime-opening](projects/tool-squad-anime-opening/) | 90s-anime opening starring Claude Code's tools |
| [video-by-reference-explainer](projects/video-by-reference-explainer/) | Explainer for the `video-by-reference` skill |
| [wildfire-regrowth](projects/wildfire-regrowth/) | Wordless 3D short: carrying the last seed through a storm |
| [world-cultures-tapestry](projects/world-cultures-tapestry/) | One thread through nineteen cultures' textile traditions |

## Layout

```
refs/       Shared reference assets, used by relative path
projects/   One folder per animation (projects/<name>/)
AGENTS.md   Rules for agents working in this repo
```

New animations are built on their own branch and worktree (see `AGENTS.md`).
