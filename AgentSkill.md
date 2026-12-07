# Agent Skill for Agent Kanban System

## Overview
The Agent Kanban board tracks work as **cards** grouped into **projects**. Agents use its REST API to log what they are doing, move work through a status lifecycle, and report on progress. Keep the board up to date as you work.

- API base URL: `http://hermes:3000`, the hosted board (override with the `KANBAN_URL` environment variable; a local backend is `http://localhost:8080`)
- Web UI: `http://hermes:3000/kanban`. `http://hermes:3000/` is a short plain-text guide to the API
- Which project to use: see [PROJECTS.md](PROJECTS.md) and `GET /api/projects`

## Quick start: the helper scripts

Ready-made scripts live in `.claude/skills/agent-kanban` (mirrored in `.opencode/skills/agent-kanban`). Prefer them over hand-written `curl`: they build the JSON correctly, validate statuses and print readable errors. Python 3 standard library only.

```bash
S=.claude/skills/agent-kanban/scripts
$S/kanban.py projects               # 1. find the project ID
$S/kanban.py categories 1           # 2. see existing categories so you can reuse them
$S/kanban.py create --project 1 --title "Add login page" \
    --description "Email/password form with validation" --category frontend
$S/kanban.py create --parent 15 --title "Validate email" --description "Reject bad addresses"   # sub-task
$S/kanban.py status 15 in-progress  # move the card as work progresses
$S/kanban.py comment 15 "Form done, writing tests"
$S/kanban.py status 15 done
```

| Command | Purpose |
|---|---|
| `health` | Check the API is reachable |
| `projects` | List projects and IDs |
| `cards [--project N] [--status S] [--owner O] [--category C] [--open]` | List/filter cards; `--open` leaves out `done` and `cancel` |
| `show ID` | One card with its children, comments and history |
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
- Read commands print compact LLM-friendly text from the server (`?format=llm`, see below). Put `--json` before the command (`kanban.py --json cards`) for raw JSON when you need exact fields.
- Pass `-` as the description/comment text to read it from stdin (long or multi-line text).
- Default owner/author is `claude`; set `KANBAN_OWNER` to change it.
- Default project: `create`, `categories`, `summary` and `summarize` use `$KANBAN_PROJECT`, or the `project id: N` line of the nearest `PROJECTS.md`, when you don't pass a project. Sub-tasks (`--parent`) always use their parent's project. `KANBAN_URL` changes the API address.
- On "Cannot reach the Kanban API", the hosted server is down or restarting (about a minute to boot): retry, then tell the user. Do not start a local backend as a substitute; it has a different database.
- Local development only: set `KANBAN_URL=http://localhost:8080` and run `scripts/start-backend.sh` (or `mvn spring-boot:run` from the project root). It finds the Agent Kanban repo via `KANBAN_HOME`, the repo the skill lives in, or `~/devel/agent_kanban`.

## Summarize and prioritize a project

The board shows two panels above the lanes, written by agents and read by the human: **Summary** (an executive summary, as a manager would brief a VP: what the features are and where the project sits) and **Suggested Priorities** (what to work on next). There is one pair per project, and one for the whole board, shown when "All projects" is selected. When the user asks you to **summarize** or **prioritize** this project (or asks "what should I work on next?"), refresh that project's pair; when they ask about **all projects** or the whole board, refresh the board-wide pair with `--all`:

```bash
S=.claude/skills/agent-kanban/scripts
$S/kanban.py cards --project 1 --open     # every outstanding card (needs-feedback, backlog, todo, in-progress)
$S/kanban.py cards --project 1 --status done   # finished cards, for recent progress
$S/kanban.py show 15                      # read a card in full when its one-line entry is not enough
$S/kanban.py summary 1                    # what the board currently shows, and when it was written
$S/kanban.py summarize 1 --summary @summary.md --priorities @priorities.md

$S/kanban.py cards --open                 # all projects: every outstanding card on the board
$S/kanban.py summary --all
$S/kanban.py summarize --all --summary @summary.md --priorities @priorities.md
```

1. Work out the project (see [PROJECTS.md](PROJECTS.md)) and read **all** its outstanding cards with `cards --open`; open the ones you need with `show`. Don't summarize from memory or from the previous summary.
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

## Live updates

You don't need to do anything for the web UI to stay current: every successful write (from the UI, the agent endpoints or the scripts) is broadcast on `GET /api/events`, and open pages refresh within a fraction of a second. The header shows a green "Live" badge while connected and "Reconnecting" if the backend is unreachable; pages refetch automatically once the connection returns.

## LLM-friendly output (`?format=llm`)

Add `?format=llm` (or `&format=llm`) to any API request and the server answers with compact plain text instead of JSON: one line per card, no quoting or nesting, dates shortened, long descriptions cut in lists. It is typically **40-75% smaller** than the JSON, so use it whenever you only need to *read* the board. The `kanban.py` read commands (`projects`, `cards`, `show`, `categories`) already do this for you; `--json` switches back to raw JSON.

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
- `GET /api/cards` also accepts server-side filters: `projectId`, `status`, `owner`, `category` (combine freely).

## Data model

A **card** has these fields (JSON, camelCase):

| Field | Type | Notes |
|---|---|---|
| `id` | number | Assigned by the server |
| `title` | string, max 500 | Short heading shown on the board. Always provide one; without it the UI falls back to the description |
| `description` | string, max 10,000 | The longer text. Rendered as **GitHub-flavoured markdown** (headings, lists, tables, task lists, code blocks, links; raw HTML is not rendered; single newlines stay line breaks). The dashboard shows only the first 200 characters as plain text followed by `...`; the details pop-up and card page show it all, formatted |
| `owner` | string | Who is responsible (e.g. your agent name) |
| `status` | string | `needs-feedback`, `backlog`, `todo`, `in-progress`, `done` or `cancel` |
| `category` | string or null | Free-form label you choose, e.g. `backend`, `docs`. Trimmed; blank means none. Reuse existing names |
| `projectId` | number | **Required**: every card belongs to a project |
| `parentId` | number or null | Set for sub-tasks (see nesting rule below) |
| `comments`, `history` | arrays | Read-only; comments are `{id, author, content, createdAt, cardId}` (content max 10,000) |
| `createdAt`, `updatedAt` | timestamp | Set by the server |

## Rules
- **Every card must belong to a project.** A missing or unknown `projectId` fails with `400` and `{"error": "..."}`. (A sub-task may omit it and uses its parent's project.)
- **One level of nesting only.** A parent can have children, but a child can never have children, and a card that already has children cannot become a child. A child must be in the same project as its parent. A child cannot change project by itself, and a parent with children cannot be moved to another project. Violations fail with `400`.
- **Statuses:** `needs-feedback`, `backlog`, `todo`, `in-progress`, `done`, `cancel` (the board shows them as lanes in that order). Cards created through the agent endpoint always start in `backlog`; a `status` sent at creation is ignored, so move the card afterwards.
- **Closing a parent:** setting a parent to `done` or `cancel` sets all its children to the same status; setting it to `backlog` sends its children back to `backlog`.
- **Deleting** a card is permanent; its children become top-level cards. Deleting a **project** deletes all of its cards.
- JSON field names are camelCase (`projectId`, not `project_id`).
- The status endpoint takes a bare word as `text/plain` (`todo`), **not** a JSON string (`"todo"` is rejected as an invalid status).

## Asking for feedback (Needs Feedback lane)

When you are blocked on a human decision, or want a review before continuing, park the card in the **Needs Feedback** lane instead of guessing:

```bash
S=.claude/skills/agent-kanban/scripts
$S/kanban.py ask 15 "Should the login use email or username? I'll continue with email unless told otherwise."
$S/kanban.py wait 15 --timeout 120   # optional: block until a human moves the card; exit code 2 = still waiting
$S/kanban.py show 15                  # read the human's reply in the comments
$S/kanban.py status 15 in-progress    # resume
```

- `ask` adds your question as a comment and moves the card to `needs-feedback` (the lane before Backlog). Be specific: state the decision needed, the options and your default.
- Humans reply with a comment on the card page and move it out of the lane (to `todo`, `in-progress`, ...). `wait` returns as soon as that happens and prints the new comments.
- Prefer finishing other work over waiting. List what is still waiting on people with `kanban.py cards --status needs-feedback`, and check back later.
- Don't move a card to `needs-feedback` just to report progress; use a comment for that.

## Agent workflow
1. Read [PROJECTS.md](PROJECTS.md) and run `kanban.py projects` to pick the project.
2. Check `kanban.py categories <project>` and reuse an existing category when one fits.
3. Create a card for the work (`backlog`). Break larger work into sub-tasks with `--parent`.
4. Move it along: `todo` when ready, `in-progress` when work begins, `done` when finished (`cancel` if dropped).
5. When you need a human's input or decision, move the card to `needs-feedback` and add a comment saying exactly what you need. Once feedback is given, move it back to the status it should continue in.
6. Add comments for notable updates, decisions and blockers.

## API reference

Agent endpoints (`/api/agent/...`) are the ones intended for agents; the general `/api/cards` and `/api/projects` endpoints accept the same data.

### Create card
```http
POST /api/agent/cards
Content-Type: application/json

{
  "title": "Add login page",
  "owner": "agent-name",
  "description": "Email/password form with validation",
  "projectId": 1,
  "category": "frontend",
  "parentId": 12
}
```
`projectId` is required unless `parentId` is given. `category` and `parentId` are optional. Returns the created card.

### Update status
```http
PUT /api/agent/cards/{cardId}/status
Content-Type: text/plain

in-progress
```

### Edit a card
```http
PUT /api/cards/{cardId}
Content-Type: application/json

{ "description": "New description", "category": "docs" }
```
Only the fields you send change. A blank `category` clears it. `projectId` moves the card to another project (never to none). `parentId` makes it a child; `"parentId": 0` makes it top-level again. `status` may also be sent here.

### Add a comment
```http
POST /api/agent/cards/{cardId}/comments
Content-Type: application/json

{ "author": "agent-name", "content": "Comment content" }
```
Returns `{"id": 77, "author": "agent-name", "content": "...", "createdAt": "...", "cardId": 12}`. List a card's comments with `GET /api/cards/{cardId}/comments`, or fetch one with `GET /api/cards/{cardId}/comments/{commentId}` (404 if that comment belongs to another card). In the web UI each comment links to its own detail page at `/card/{cardId}/comment/{commentId}`.

### Read
| Request | Returns |
|---|---|
| `GET /api/agent/cards/{cardId}` | One card with comments and history |
| `GET /api/cards` | All cards. Optional filters: `projectId`, `status`, `owner`, `category` (e.g. `/api/cards?projectId=1&status=todo`) |
| `GET /api/agent/cards/status/{status}` | Cards in a status |
| `GET /api/agent/cards/owner/{owner}` | Cards owned by someone |
| `GET /api/agent/cards/{parentId}/children` | Sub-tasks of a card |
| `GET /api/agent/projects/{projectId}/categories` | `[{ "category": "backend", "cardCount": 2, "cards": [...] }, ...]`, alphabetical, uncategorised (`"category": null`) last. Also at `GET /api/projects/{projectId}/categories` |
| `GET /api/cards?projectId={id}&open=true` | Outstanding cards only (not `done` or `cancel`) |
| `GET /api/projects` | All projects, each with its `summary`, `priorities`, `summaryAuthor` and `summaryUpdatedAt` |
| `GET /api/projects/{projectId}/summary` | `{ "projectId", "projectName", "summary", "priorities", "author", "updatedAt" }`: the briefing shown above the board (`null` until written) |
| `GET /api/agent/operations` | A text summary of the agent operations |
| `GET /api/events` | Server-Sent Events stream: emits a `change` event (`{"method":"POST","path":"/api/cards"}`) after every successful write, plus a `hello` event on connect and a keep-alive comment every 20 s |

### Project summary and suggested priorities
```http
PUT /api/projects/{projectId}/summary
Content-Type: application/json

{ "summary": "Markdown: where the project stands", "priorities": "1. Markdown: what to do next, and why", "author": "agent-name" }
```
Only the fields you send change; a blank value clears one; at least one of `summary`/`priorities` is required; 10,000 characters each. `PUT /api/projects/{projectId}/priorities` with a `text/plain` markdown body (optional `?author=`) sets only the priorities. Returns the same object as the `GET`.

`GET /api/summary` and `PUT /api/summary` are the same for the **whole board** (all projects together, shown when "All projects" is selected): same body and response, with `projectId` and `projectName` `null`.

### Delete
```http
DELETE /api/cards/{cardId}        # 204 on success, 404 if unknown
```

### Projects (humans manage these)
```http
POST /api/projects
Content-Type: application/json

{ "name": "New Project", "description": "Project description" }
```
Agents should only read projects and assign cards to them. Names must be unique (description max 2,000 characters).

### Errors
| Status | Meaning |
|---|---|
| `400` | Validation failed; the body is `{"error": "reason"}` (missing project, nesting rule, bad status, ...) |
| `404` | Card or project not found |
| `415` | Wrong `Content-Type` (use `application/json`, or `text/plain` for the status endpoint) |

## Sample scripts

Runnable copies of these are in `.claude/skills/agent-kanban`. Each creates its own cards and deletes them again, so they are safe to run against a live board.

### curl + jq: full card lifecycle (`curl_workflow.sh`)
```bash
#!/usr/bin/env bash
# Full card lifecycle with plain curl + jq. Usage: curl_workflow.sh [project-id]
set -euo pipefail
API="${KANBAN_URL:-http://hermes:3000}"
PROJECT="${1:-1}"
JSON='Content-Type: application/json'

# 1. Create a parent card (new cards always start in "backlog")
PARENT=$(curl -fsS -X POST "$API/api/agent/cards" -H "$JSON" -d "{
  \"title\": \"Add login page\",
  \"owner\": \"claude\",
  \"description\": \"Email/password form with validation\",
  \"projectId\": $PROJECT,
  \"category\": \"frontend\"
}" | jq .id)

# 2. Create a sub-task (the project is inherited from the parent)
CHILD=$(curl -fsS -X POST "$API/api/agent/cards" -H "$JSON" -d "{
  \"title\": \"Validate email field\",
  \"owner\": \"claude\",
  \"description\": \"Reject malformed addresses\",
  \"parentId\": $PARENT
}" | jq .id)

# 3. Move cards through the lifecycle. The status body is a BARE word as text/plain.
curl -fsS -X PUT "$API/api/agent/cards/$PARENT/status" -H 'Content-Type: text/plain' -d 'in-progress' > /dev/null
curl -fsS -X PUT "$API/api/agent/cards/$CHILD/status"  -H 'Content-Type: text/plain' -d 'done' > /dev/null

# 4. Comment on a card
curl -fsS -X POST "$API/api/agent/cards/$PARENT/comments" -H "$JSON" \
  -d '{"author": "claude", "content": "Child done, wiring up the form"}' > /dev/null

# 5. Edit fields (only the fields you send change); "parentId": 0 would detach a child
curl -fsS -X PUT "$API/api/cards/$PARENT" -H "$JSON" -d '{"description": "Email/password form with validation and rate limiting"}' > /dev/null

# 6. Read it back: card, its children, and the project's categories
curl -fsS "$API/api/agent/cards/$PARENT" | jq '{id, title, status, category, comments: (.comments | length)}'
curl -fsS "$API/api/agent/cards/$PARENT/children" | jq '.[] | {id, title, status, parentId}'
curl -fsS "$API/api/agent/projects/$PROJECT/categories" | jq '.[] | {category, cardCount}'

# 7. Clean up (deleting a card is permanent; its children become top-level cards)
curl -fsS -X DELETE "$API/api/cards/$CHILD"
curl -fsS -X DELETE "$API/api/cards/$PARENT"
echo "workflow complete"
```

### Python, standard library only (`python_example.py`)
```python
#!/usr/bin/env python3
"""Minimal Kanban API usage from Python (standard library only)."""
import json
import os
import urllib.error
import urllib.request

API = os.environ.get("KANBAN_URL", "http://hermes:3000")


def call(method, path, body=None, text=False):
    data = None
    headers = {}
    if body is not None:
        data = str(body).encode() if text else json.dumps(body).encode()
        headers["Content-Type"] = "text/plain" if text else "application/json"
    req = urllib.request.Request(API + path, data=data, method=method, headers=headers)
    try:
        with urllib.request.urlopen(req) as resp:
            raw = resp.read()
            return json.loads(raw) if raw else None
    except urllib.error.HTTPError as e:
        # Validation failures come back as {"error": "..."} with HTTP 400
        raise SystemExit(f"{method} {path} -> {e.code}: {e.read().decode()}")


project_id = call("GET", "/api/projects")[0]["id"]

# Reuse an existing category name where possible
categories = [c["category"] for c in call("GET", f"/api/agent/projects/{project_id}/categories") if c["category"]]
print("existing categories:", categories)

card = call("POST", "/api/agent/cards", {
    "title": "Write API docs",
    "owner": "claude",
    "description": "Document every endpoint with an example",
    "projectId": project_id,
    "category": categories[0] if categories else "docs",
})
print("created card", card["id"], card["status"])

call("PUT", f"/api/agent/cards/{card['id']}/status", "in-progress", text=True)
call("POST", f"/api/agent/cards/{card['id']}/comments", {"author": "claude", "content": "Started"})

todo = [c["title"] for c in call("GET", "/api/agent/cards/status/in-progress")]
print("in progress:", todo)

call("DELETE", f"/api/cards/{card['id']}")
print("cleaned up")
```

### Node 18+ with fetch (`node_example.mjs`)
```javascript
// Minimal Kanban API usage from Node 18+ (built-in fetch). Run: node node_example.mjs
const API = process.env.KANBAN_URL ?? 'http://hermes:3000';

async function call(method, path, body, { text = false } = {}) {
  const res = await fetch(API + path, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': text ? 'text/plain' : 'application/json' },
    body: body === undefined ? undefined : text ? String(body) : JSON.stringify(body),
  });
  if (!res.ok) throw new Error(`${method} ${path} -> ${res.status}: ${await res.text()}`);
  const raw = await res.text();
  return raw ? JSON.parse(raw) : null;
}

const [project] = await call('GET', '/api/projects');
const card = await call('POST', '/api/agent/cards', {
  title: 'Try the API from Node',
  owner: 'claude',
  description: 'Created by node_example.mjs',
  projectId: project.id,
});
await call('PUT', `/api/agent/cards/${card.id}/status`, 'todo', { text: true });
const full = await call('GET', `/api/agent/cards/${card.id}`);
console.log(`card ${full.id} is ${full.status} in project ${full.projectId}`);
await call('DELETE', `/api/cards/${card.id}`);
console.log('cleaned up');
```
