---
description: Work with the Agent Kanban board (list, show, create, move, comment, ask, summarize)
argument-hint: [cards|show ID|create TITLE|status ID STATUS|comment ID TEXT|ask ID TEXT|summarize|next|...]
allowed-tools: Bash(~/.claude/skills/agent-kanban/scripts/kanban.py:*), Bash(~/.claude/skills/agent-kanban/scripts/kanban.py)
---

Use the `agent-kanban` skill to carry out this board request: **$ARGUMENTS**

Run everything through `~/.claude/skills/agent-kanban/scripts/kanban.py` (run it with `--help` or `<command> --help` if unsure). Follow the skill's rules, including its project lookup (`PROJECTS.md`, `$KANBAN_PROJECT`, or `kanban.py projects`). Never create projects, and never delete a card unless the request clearly says to.

Interpret the request like this:

- **Empty**: run `kanban.py health`, then `kanban.py cards --open` for the current project (default project, or all projects if none is set) and give a short readout: what needs feedback, what is in progress, what is up next.
- **Starts with a `kanban.py` command** (`cards`, `show`, `categories`, `summary`, `create`, `status`, `comment`, `ask`, `wait`, `edit`, `delete`, `projects`, `health`): pass the arguments straight through. `delete` needs the user to have said so; add `--yes` only then.
- **`summarize` or `prioritize`** (optionally `--all`): follow the skill's "Summarize and prioritize a project" steps, save the result with `kanban.py summarize`, and give the user the summary and your recommendation for what to work on next.
- **`next`**, "what should I work on": read `cards --open`, check `needs-feedback` first, and recommend one card with a one-line reason. Don't change anything.
- **Free text** (for example "log a card for the login bug" or "mark 15 done"): work out the matching command(s) and run them. If a required detail is missing (which card, which project), ask rather than guess.

Finish by saying what you changed on the board (card IDs, statuses, comments) or, for read requests, the answer. Keep it short.
