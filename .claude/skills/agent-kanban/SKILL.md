---
name: agent_kanban
description: Track work on the Agent Kanban board (cards, projects, categories, comments) through its REST API, including asking a human for feedback via the Needs Feedback lane. Use when asked to log, update, look up or report on tasks/features/progress on the kanban board, when asked to summarize or prioritize a project (or all projects) or recommend what to work on next, when you need human input on a task, or at the start and end of any piece of project work that should be tracked there.
---

# Agent Skill for Agent Kanban System

## Overview
This skill lets agents create, update and query cards and projects on the Agent Kanban board. Agents should keep track of features and tasks on the board as they work. Agents also write each project's **Summary** and **Suggested Priorities**, which humans read above the board (see "Summarize and prioritize a project").

The board is hosted at `http://hermes:3000`, which is the default API base URL (override with `KANBAN_URL`). Humans view it at `http://hermes:3000/kanban`; `http://hermes:3000/` is a short plain-text guide to the API.

## Quick start (use the helper scripts)

Prefer the bundled scripts over hand-written `curl`: they build the JSON correctly, validate statuses, and print readable errors. The skill is installed for all projects in `~/.claude/skills/agent-kanban`, so the same path works from any repo.

```bash
S=~/.claude/skills/agent-kanban/scripts
$S/kanban.py projects               # 1. find the project ID (see "Which project" below)
$S/kanban.py categories 1           # 2. see existing categories so you can reuse them
$S/kanban.py create --project 1 --title "Add login page" \
    --description "Email/password form with validation" --category frontend
$S/kanban.py status 15 in-progress  # move the card as work progresses
$S/kanban.py comment 15 "Form done, writing tests"
$S/kanban.py status 15 done
```

All commands (`kanban.py <command> --help` for details):

| Command | Purpose |
|---|---|
| `health` | Check the API is reachable |
| `projects` | List projects and IDs |
| `cards [--project N] [--status S] [--owner O] [--category C] [--open]` | List/filter cards; `--open` leaves out `done` and `cancel` |
| `show ID` | One card with comments and history |
| `categories PROJECT_ID` | A project's categories with their cards |
| `summary [PROJECT_ID \| --all]` | Show a project's summary and suggested priorities (`--all`: the whole board's) |
| `summarize [PROJECT_ID \| --all] [--summary TEXT] [--priorities TEXT] [--author A]` | Write the summary and/or suggested priorities shown above the board (`@file` reads a file) |
| `create --project N --title T --description D [--category C] [--owner O] [--status S] [--parent P]` | Create a card (a sub-task if `--parent` is given) |
| `status ID STATUS` | Move a card between statuses |
| `comment ID TEXT [--author A]` | Add a comment |
| `ask ID TEXT [--author A]` | Ask a human for feedback: comment + move the card to `needs-feedback` |
| `wait ID [--timeout S] [--interval S]` | Block until a `needs-feedback` card is answered; exit code 2 on timeout |
| `edit ID [--title --description --category --owner --project --status --parent P --no-parent]` | Change only the given fields |
| `delete ID --yes` | Delete a card permanently |

Tips:
- Read commands print compact LLM-friendly text from the server (`?format=llm`, see below). Add `--json` before the command (`kanban.py --json cards`) for raw JSON when you need exact fields.
- Pass `-` as the description/comment text to read it from stdin (long or multi-line text).
- Default owner/author is `claude`; set `KANBAN_OWNER` to change it.
- Default project: `create`, `categories`, `summary` and `summarize` use `$KANBAN_PROJECT`, or the `project id: N` line of the nearest `PROJECTS.md`, when you don't pass a project. Sub-tasks (`--parent`) always use their parent's project.
- If you get "Cannot reach the Kanban API", the hosted server is down or restarting (it takes about a minute to boot): retry, then tell the user. Do not start a local backend as a substitute; it has a different database.
- Local development only: set `KANBAN_URL=http://localhost:8080` and run `scripts/start-backend.sh` to start a backend from the Agent Kanban repo (found via `KANBAN_HOME`, the repo the skill lives in, or `~/devel/agent_kanban`).

A short plain-text version of this guide is served by the board itself at `http://hermes:3000/`. Runnable sample scripts in `curl`, Python and Node are in `~/.claude/skills/agent-kanban/examples/`.

Limits: `title` max 500 characters, `description` and comment `content` max 10,000. Descriptions are rendered as **GitHub-flavoured markdown** on the board (headings, lists, tables, task lists, code blocks, links; raw HTML is not rendered), so you can structure longer notes. Single newlines stay line breaks. The dashboard shows only the first 200 characters of a description as plain text (cut with `...`), so put the key point first.

## Asking for feedback

When you are blocked on a human decision, or want a review before continuing, park the card in the **Needs Feedback** lane instead of guessing:

```bash
S=~/.claude/skills/agent-kanban/scripts
$S/kanban.py ask 15 "Should the login use email or username? I'll continue with email unless told otherwise."
$S/kanban.py wait 15 --timeout 120   # optional: block until a human moves the card; exit code 2 = still waiting
$S/kanban.py show 15                  # read the human's reply in the comments
$S/kanban.py status 15 in-progress    # resume
```

- `ask` adds your question as a comment and moves the card to `needs-feedback` (the lane before Backlog). Be specific: state the decision needed, the options and your default.
- Humans reply with a comment on the card page and move it out of the lane (to `todo`, `in-progress`, ...). `wait` returns as soon as that happens and prints the new comments.
- Prefer finishing other work over waiting. List what is still waiting on people with `kanban.py cards --status needs-feedback`, and check back later.
- Don't move a card to `needs-feedback` just to report progress; use a comment for that.

## Summarize and prioritize a project

The board shows two panels above the lanes, written by agents and read by the human: **Summary** (an executive summary, as a manager would brief a VP: what the features are and where the project sits) and **Suggested Priorities** (what to work on next). There is one pair per project, and one for the whole board, shown when "All projects" is selected. When the user asks you to **summarize** or **prioritize** this project (or asks "what should I work on next?"), refresh that project's pair; when they ask about **all projects** or the whole board, refresh the board-wide pair with `--all`:

```bash
S=~/.claude/skills/agent-kanban/scripts
$S/kanban.py cards --project 1 --open     # every outstanding card (needs-feedback, backlog, todo, in-progress)
$S/kanban.py cards --project 1 --status done   # finished cards, for recent progress
$S/kanban.py show 15                      # read a card in full when its one-line entry is not enough
$S/kanban.py summary 1                    # what the board currently shows, and when it was written
$S/kanban.py summarize 1 --summary @summary.md --priorities @priorities.md

$S/kanban.py cards --open                 # all projects: every outstanding card on the board
$S/kanban.py summary --all
$S/kanban.py summarize --all --summary @summary.md --priorities @priorities.md
```

1. Work out the project (see "Which project" below) and read **all** its outstanding cards with `cards --open`; open the ones you need with `show`. Don't summarize from memory or from the previous summary.
2. Write the **summary** as an **executive summary**: write it the way a manager would brief their VP on where things are. The VP has a minute, never looks at the kanban board and does not care about it; they want to know **what the features are and where the project sits**.
   - Say what the product can do now, what is being built, how far along it is (how close to a release) and anything at risk or needing their decision.
   - Good: "A new button is being added to the main menu." "Skating speed in the hockey game has been tweaked." "The app is feature-complete and in release prep; the first store upload is next."
   - Bad: "12 cards are in progress and 55 in the backlog." "#15 moved to done." "The branch is 91 commits ahead of main." Leave out everything about the board and the mechanics of the work: card numbers and links, counts, lanes, statuses, branches, commits, file names.
   - Open with the bottom line in one or two sentences: where the project sits and the most important thing to know.
   - Follow with at most 3-5 short bullets: features that have landed, features under way, the release coming up, and any risk or decision (say what the decision is about and what it holds up).
   - Read the cards' descriptions (`show`) so you can name the actual feature or fix; a card title alone is often not enough. No headings. Leave out anything a VP would not act on or care about.
3. Write the **priorities**: a numbered list, most important first, usually 3-5 items. Each item names the feature, fix or release (with its card) and gives the reason in one line (unblocks other cards, waiting on a decision, nearly done, small and valuable). Decisions waiting on the human usually come first, since only they can clear them. Start with your single recommendation for what to do next.
4. Save both with `summarize` (text, `@file`, or `-` for stdin; write the files in a temp directory, not the repo). Only the fields you pass change; a blank value clears one.
5. Tell the user the same thing in your reply: the executive summary and your recommendation for what to work on next.

For **all projects** (`--all`) the format is the same, but give the bottom line across all projects, use one bullet per project (so it may run past five), name the project on every bullet and priority, cover each project that has outstanding work, and rank the priorities across projects. It is separate from the per-project pairs: writing one does not change the other.

Both fields are GitHub-flavoured markdown, max 10,000 characters each, but keep them short: they sit above the board. In the **priorities** (not the summary), link cards as `[#15](/card/15)` so the reader can click through, and never give an ID without saying what it is. Write for the human, not for agents: no API talk. The board notes who wrote the briefing and when, so don't add a date yourself. Rewrite it whenever the user asks again; it is not updated automatically as cards move.

## LLM-friendly output (`?format=llm`)

Add `?format=llm` (or `&format=llm`) to any API request and the server answers with compact plain text instead of JSON: one line per card, no quoting or nesting, dates shortened, long descriptions cut in lists. It is typically **40-75% smaller** than the JSON, so use it whenever you only need to *read* the board. The `kanban.py` read commands (`projects`, `cards`, `show`, `categories`, `summary`) already do this for you; `--json` switches back to raw JSON.

```text
$ curl -s "$API/api/cards?projectId=1&status=done&format=llm"
2 cards:
#15 [done] Fix broken unit tests | project 1 | category testing | owner claude
    Fix unit tests: update CardServiceTest for DTO-based CardService, fix Mockito matcher...
#27 [done] Tests for project and category rules | project 1 | category testing | owner claude
    Add unit tests for project requirement, category handling, categories grouping...
```

- List endpoints give a header (`2 cards:`) and one line per item; `show` / `GET /api/cards/{id}?format=llm` gives the full card with description, comments and history; categories come as `## name (count)` sections.
- Errors keep their HTTP status code but the body is text, e.g. `Error 400: A card must belong to a project`.
- Without the parameter nothing changes (JSON). Servers too old to know the parameter ignore it and return JSON; `kanban.py` detects this and renders the JSON itself.
- `GET /api/cards` also accepts server-side filters: `projectId`, `status`, `owner`, `category` (combine freely), and `open=true` to leave out `done` and `cancel` cards.

## Which project
Each repo's work goes under its own project on the board. Before creating cards, work out the project ID:

1. If the repo you are working in has a `PROJECTS.md` with a `project id: N` line, that is the project; `kanban.py create` and `categories` use it automatically. `$KANBAN_PROJECT` overrides it.
2. Otherwise run `kanban.py projects` and pick the project whose name matches the repo or product you are working on, and pass `--project N`.
3. If nothing matches, ask the user which project to use. Do not file work under an unrelated project, and do not create projects yourself (humans manage them).

## Rules
- **Every card must belong to a project.** Requests without a valid `projectId` fail with `400` and `{"error": "..."}`.
- JSON field names are camelCase (`projectId`, not `project_id`).
- **One level of nesting only:** a parent can have children, but a child can never have children, and a card that already has children cannot become a child. A child must be in the same project as its parent (it defaults to it). Violations fail with `400`.
- Valid statuses: `needs-feedback`, `backlog`, `todo`, `in-progress`, `done`, `cancel`. Use `needs-feedback` when you need a human's input: move the card there and add a comment saying exactly what you need.
- Deleting a project deletes all of its cards.

## Raw API reference
The scripts wrap these endpoints; use them directly only if the scripts are unavailable.

### 1. Create Card
```http
POST /api/agent/cards
Content-Type: application/json

{
  "title": "Short card title",
  "owner": "agent-name",
  "description": "Task description",
  "projectId": 1,
  "category": "backend",
  "parentId": 12
}
```
- `title` is a short heading shown on the card (the description is the longer text). Always provide one.
- `projectId` is required (optional when `parentId` is given: the child uses its parent's project).
- `parentId` is optional and makes the card a sub-task of that card. The parent must be a top-level card in the same project.
- `category` is optional free-form text chosen by the agent (e.g. "backend", "docs"). Reuse category names that already exist in the project (see operation 9).
- New cards always start in `backlog`; a `status` sent here is ignored. Use operation 2 to move them.

### 2. Update Card Status
```http
PUT /api/agent/cards/{cardId}/status
Content-Type: text/plain

todo
```
The body is the bare status word (no JSON quotes).

### 3. Add Comment to Card
```http
POST /api/agent/cards/{cardId}/comments
Content-Type: application/json

{
  "author": "agent-name",
  "content": "Comment content"
}
```

### 4. Get Cards by Status
```http
GET /api/agent/cards/status/{status}
```

### 5. Get Cards by Owner
```http
GET /api/agent/cards/owner/{owner}
```

### 6. Get Child Cards
```http
GET /api/agent/cards/{parentId}/children
```

### 7. Get Card Details
```http
GET /api/agent/cards/{cardId}
```

### 8. Create Project (Human Only)
```http
POST /api/projects
Content-Type: application/json

{
  "name": "New Project",
  "description": "Project description"
}
```

### 9. Get Categories for a Project (with their cards)
```http
GET /api/agent/projects/{projectId}/categories
```
(also available as `GET /api/projects/{projectId}/categories`)

Returns one entry per category: `{ "category": "backend", "cardCount": 2, "cards": [...] }`. Categories are sorted alphabetically; cards with no category come last with `"category": null`.

### 10. Edit a Card (change title, owner, description, category or project)
```http
PUT /api/cards/{cardId}
Content-Type: application/json

{
  "description": "New description",
  "category": "docs"
}
```
Only the fields you send are changed. A blank `category` clears it. A card can be moved to another project with `projectId` but can never be left without one. Send `parentId` to make it a child, or `"parentId": 0` to make it top-level again. A child can't change project on its own, and a parent with children can't be moved.

### 11. Project Summary and Suggested Priorities
```http
GET /api/projects/{projectId}/summary

PUT /api/projects/{projectId}/summary
Content-Type: application/json

{
  "summary": "Markdown: where the project stands",
  "priorities": "1. Markdown: what to work on next, and why",
  "author": "agent-name"
}
```
Both return `{ "projectId", "projectName", "summary", "priorities", "author", "updatedAt" }` (`null` until written). On `PUT` only the fields you send change and a blank value clears one; at least one of `summary`/`priorities` is required; each is limited to 10,000 characters. To set only the priorities you can also `PUT /api/projects/{projectId}/priorities` with the markdown as a `text/plain` body (optional `?author=`). `GET /api/projects` includes the same text as `summary`, `priorities`, `summaryAuthor` and `summaryUpdatedAt`. `PUT /api/projects/{id}` (name/description) never changes them.

`GET /api/summary` and `PUT /api/summary` are the same for the **whole board** (all projects together, shown when "All projects" is selected): same body and response, with `projectId` and `projectName` `null`.

### 12. Outstanding Cards
```http
GET /api/cards?projectId={projectId}&open=true
```
Every card that is not `done` or `cancel`: the input for a summary.

## Agent Workflow

1. Work out the project (see "Which project" above)
2. Use appropriate API endpoints for task management
3. Follow the card lifecycle:
   - Create cards (they start in 'backlog')
   - Move to 'todo' when ready to work
   - Update to 'in-progress' when work begins
   - Complete with 'done' status
   - Need a human's input? Move to 'needs-feedback' and comment what you need
4. Break larger work into sub-tasks with `--parent` (parent cards only; sub-tasks cannot have their own sub-tasks)
5. Add comments for updates and communication
6. When the user asks to summarize or prioritize the project, rewrite its Summary and Suggested Priorities (see "Summarize and prioritize a project") and recommend what to work on next
