#!/usr/bin/env python3
"""Command-line client for the Agent Kanban API (standard library only).

Usage: kanban.py [--json] <command> [args]      (run with --help for the full list)

Environment:
  KANBAN_URL      API base URL (default http://hermes:3000, the hosted board)
  KANBAN_OWNER    default owner/author for created cards and comments (default "claude")
  KANBAN_PROJECT  default project ID for `create`, `categories`, `summary` and `summarize`. If unset, a `project id: N` line in the
                  nearest PROJECTS.md (searching from the current directory upwards) is used.
"""
import argparse
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

BASE = os.environ.get("KANBAN_URL", "http://hermes:3000").rstrip("/")
OWNER = os.environ.get("KANBAN_OWNER", "claude")
STATUSES = ["needs-feedback", "backlog", "todo", "in-progress", "done", "cancel"]


class ApiError(Exception):
    pass


def default_project():
    """The project this checkout works on: $KANBAN_PROJECT, else `project id: N` in the nearest PROJECTS.md."""
    env = os.environ.get("KANBAN_PROJECT", "").strip()
    if env.isdigit():
        return int(env)
    here = Path.cwd().resolve()
    for folder in [here, *here.parents]:
        projects_md = folder / "PROJECTS.md"
        if projects_md.is_file():
            match = re.search(r"^\s*project id:\s*(\d+)\s*$", projects_md.read_text(errors="replace"), re.I | re.M)
            return int(match.group(1)) if match else None  # the nearest PROJECTS.md decides
    return None


def _request(method, path, data=None, headers=None):
    """Send a request and return (body bytes, content type). Errors become ApiError."""
    req = urllib.request.Request(BASE + path, data=data, method=method, headers=headers or {})
    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            return resp.read(), resp.headers.get_content_type()
    except urllib.error.HTTPError as e:
        detail = e.read().decode(errors="replace")
        try:
            detail = json.loads(detail).get("error", detail)
        except ValueError:
            pass
        hint = {404: "not found", 400: "rejected"}.get(e.code, "failed")
        raise ApiError(f"{method} {path} {hint} (HTTP {e.code}): {detail}")
    except urllib.error.URLError as e:
        raise ApiError(
            f"Cannot reach the Kanban API at {BASE} ({e.reason}). Check that the server is up, or set "
            f"KANBAN_URL (for a local backend: KANBAN_URL=http://localhost:8080 and scripts/start-backend.sh)."
        )


def call(method, path, body=None, text=False):
    """Send a request; body is JSON unless text=True (then sent as text/plain). Returns parsed JSON."""
    data = None
    headers = {}
    if body is not None:
        if text:
            data, headers["Content-Type"] = str(body).encode(), "text/plain"
        else:
            data, headers["Content-Type"] = json.dumps(body).encode(), "application/json"
    raw, _ = _request(method, path, data, headers)
    return json.loads(raw) if raw else None


def get_llm(path):
    """GET with ?format=llm: the server answers with compact plain text made for LLMs (fewer tokens than JSON).

    Returns None when the server is too old to know the parameter (it ignores it and sends JSON),
    so callers can fall back to rendering the JSON themselves.
    """
    raw, ctype = _request("GET", path + ("&" if "?" in path else "?") + "format=llm")
    return raw.decode("utf-8", "replace") if ctype == "text/plain" else None


def read_text(value):
    """'-' means read the text from stdin (handy for long or multi-line descriptions)."""
    return sys.stdin.read().strip() if value == "-" else value


def read_text_or_file(value):
    """As read_text, and '@path' reads the text from a file (use '@@...' for text that starts with @)."""
    if value.startswith("@@"):
        return value[1:]
    if value.startswith("@"):
        try:
            return Path(value[1:]).expanduser().read_text().strip()
        except OSError as e:
            raise ApiError(f"cannot read {value[1:]}: {e.strerror}")
    return read_text(value)


def project_or_default(project):
    if project is None:
        project = default_project()
    if project is None:
        raise ApiError("pass a project ID (no default: set KANBAN_PROJECT or add `project id: N` to PROJECTS.md)")
    return project


def card_line(c):
    cat = f" [{c['category']}]" if c.get("category") else ""
    title = c.get("title") or (c.get("description") or "")[:60]
    return f"#{c['id']:<4} {c.get('status') or 'backlog':<11} p{c.get('projectId')}{cat}  {title}  ({c.get('owner')})"


def show_card(c):
    print(f"#{c['id']}  {c.get('title') or '(no title)'}")
    print(f"  status:      {c.get('status') or 'backlog'}")
    print(f"  project:     {c.get('projectId')}")
    print(f"  category:    {c.get('category') or '-'}")
    print(f"  owner:       {c.get('owner')}")
    print(f"  parent:      {c.get('parentId') or '-'}")
    children = call("GET", f"/api/agent/cards/{c['id']}/children")
    for ch in children:
        print(f"  child:       {card_line(ch)}")
    print(f"  description: {c.get('description')}")
    for cm in c.get("comments") or []:
        print(f"  comment by {cm.get('author')}: {cm.get('content')}")
    for h in c.get("history") or []:
        print(f"  history: {h.get('action')} {h.get('oldValue') or ''} -> {h.get('newValue') or ''}")


def check_status(status):
    if status not in STATUSES:
        raise ApiError(f"invalid status '{status}'; use one of: {', '.join(STATUSES)}")


# --- commands -------------------------------------------------------------

def cmd_health(a):
    projects = call("GET", "/api/projects")
    print(f"OK: {BASE} is up ({len(projects)} projects)")


def cmd_projects(a):
    if not a.json:
        text = get_llm("/api/projects")
        if text is not None:
            return print(text)
    projects = call("GET", "/api/projects")
    if a.json:
        return print(json.dumps(projects, indent=2))
    for p in projects:
        print(f"{p['id']:<4} {p['name']}  -  {p.get('description') or ''}")


def cmd_cards(a):
    if not a.json:
        query = {"projectId": a.project, "status": a.status, "owner": a.owner, "category": a.category,
                 "open": "true" if a.open else None}
        qs = urllib.parse.urlencode({k: v for k, v in query.items() if v is not None})
        text = get_llm("/api/cards" + ("?" + qs if qs else ""))
        if text is not None:
            return print(text)
    cards = call("GET", "/api/cards")
    for field, want in (("projectId", a.project), ("status", a.status), ("owner", a.owner), ("category", a.category)):
        if want is not None:
            cards = [c for c in cards if (c.get(field) or ("backlog" if field == "status" else None)) == want]
    if a.open:
        cards = [c for c in cards if c.get("status") not in ("done", "cancel")]
    if a.json:
        return print(json.dumps(cards, indent=2))
    for c in cards:
        print(card_line(c))
    print(f"-- {len(cards)} card(s)")


def cmd_show(a):
    if not a.json:
        text = get_llm(f"/api/cards/{a.id}")
        if text is not None:
            print(text)
            children = get_llm(f"/api/agent/cards/{a.id}/children")
            if children and children != "No results.":
                print("Sub-tasks:\n" + children)
            return
    c = call("GET", f"/api/cards/{a.id}")
    print(json.dumps(c, indent=2)) if a.json else show_card(c)


def cmd_categories(a):
    a.project = project_or_default(a.project)
    if not a.json:
        text = get_llm(f"/api/agent/projects/{a.project}/categories")
        if text is not None:
            return print(text)
    cats = call("GET", f"/api/agent/projects/{a.project}/categories")
    if a.json:
        return print(json.dumps(cats, indent=2))
    for c in cats:
        print(f"{c['category'] or '(uncategorised)'}  ({c['cardCount']})")
        for card in c["cards"]:
            print("   " + card_line(card))


def summary_scope(s):
    return f"Project #{s['projectId']} {s.get('projectName') or ''}" if s.get("projectId") else "All projects (whole board)"


def summary_path(a):
    """API path of the briefing: the whole board's with --all, else a project's."""
    if a.all:
        if a.project is not None:
            raise ApiError("pass either a project ID or --all, not both")
        return "/api/summary"
    return f"/api/projects/{project_or_default(a.project)}/summary"


def print_summary(s):
    print(summary_scope(s))
    if s.get("updatedAt"):
        print(f"Updated: {s['updatedAt'][:16].replace('T', ' ')}" + (f" by {s['author']}" if s.get("author") else ""))
    else:
        print("Summary and priorities: not written yet")
    print("Summary:\n" + (s.get("summary") or "(none)"))
    print("Suggested priorities:\n" + (s.get("priorities") or "(none)"))


def cmd_summary(a):
    """Show the summary and suggested priorities that humans see above the project's board."""
    path = summary_path(a)
    if not a.json:
        text = get_llm(path)
        if text is not None:
            return print(text)
    s = call("GET", path)
    print(json.dumps(s, indent=2)) if a.json else print_summary(s)


def cmd_summarize(a):
    """Write the project's summary and/or suggested priorities (markdown, shown to humans above the board)."""
    path = summary_path(a)
    if a.summary is None and a.priorities is None:
        raise ApiError("nothing to write; pass --summary and/or --priorities (text, @file, or - for stdin)")
    if a.summary == "-" and a.priorities == "-":
        raise ApiError("only one of --summary/--priorities can be read from stdin; use @file for the other")
    body = {"author": a.author}
    if a.summary is not None:
        body["summary"] = read_text_or_file(a.summary)
    if a.priorities is not None:
        body["priorities"] = read_text_or_file(a.priorities)
    s = call("PUT", path, body)
    if a.json:
        return print(json.dumps(s, indent=2))
    written = " and ".join(n for n in ("summary", "priorities") if n in body)
    where = "that project" if s.get("projectId") else '"All projects"'
    print(f"wrote {written} for {summary_scope(s)}; shown at {BASE}/kanban with {where} selected")


def cmd_create(a):
    body = {
        "title": a.title,
        "owner": a.owner,
        "description": read_text(a.description),
    }
    project = a.project
    if project is None and a.parent is None:
        project = default_project()  # a child uses its parent's project, so only default top-level cards
    if project is not None:
        body["projectId"] = project
    if a.parent is not None:
        body["parentId"] = a.parent  # a child defaults to its parent's project
    if a.category:
        body["category"] = a.category
    if a.status:
        check_status(a.status)
    card = call("POST", "/api/agent/cards", body)
    if a.status and a.status != "backlog":  # new cards always start in backlog
        card = call("PUT", f"/api/agent/cards/{card['id']}/status", a.status, text=True)
    print(json.dumps(card, indent=2)) if a.json else print("created " + card_line(card))


def cmd_status(a):
    check_status(a.status)
    card = call("PUT", f"/api/agent/cards/{a.id}/status", a.status, text=True)
    print(json.dumps(card, indent=2)) if a.json else print("updated " + card_line(card))


def cmd_comment(a):
    c = call("POST", f"/api/agent/cards/{a.id}/comments", {"author": a.author, "content": read_text(a.text)})
    print(json.dumps(c, indent=2)) if a.json else print(f"commented on #{a.id}")


def cmd_ask(a):
    """Ask a human for feedback: comment what you need, then park the card in the needs-feedback lane."""
    call("POST", f"/api/agent/cards/{a.id}/comments", {"author": a.author, "content": read_text(a.text)})
    card = call("PUT", f"/api/agent/cards/{a.id}/status", "needs-feedback", text=True)
    print(json.dumps(card, indent=2)) if a.json else print("asked for feedback: " + card_line(card))


def cmd_wait(a):
    """Block until a card leaves needs-feedback, then print the comments added meanwhile."""
    card = call("GET", f"/api/cards/{a.id}")
    if card.get("status") != "needs-feedback":
        raise ApiError(f"card #{a.id} is not waiting for feedback (status: {card.get('status') or 'backlog'})")
    seen = max([c["id"] for c in card.get("comments") or []], default=0)
    deadline = time.time() + a.timeout
    while time.time() < deadline:
        time.sleep(min(a.interval, max(0.0, deadline - time.time())))
        card = call("GET", f"/api/cards/{a.id}")
        if card.get("status") != "needs-feedback":
            new = [c for c in card.get("comments") or [] if c["id"] > seen]
            if a.json:
                return print(json.dumps({"status": card.get("status"), "newComments": new}, indent=2))
            print(f"feedback received; #{a.id} is now {card.get('status')}")
            for c in new:
                print(f"  comment by {c.get('author')}: {c.get('content')}")
            if not new:
                print("  (no new comments; check the card for details)")
            return
    print(f"still waiting for feedback on #{a.id} after {a.timeout}s; run `wait {a.id}` again to keep waiting")
    sys.exit(2)


def cmd_edit(a):
    body = {}
    for field in ("title", "description", "category", "owner"):
        v = getattr(a, field)
        if v is not None:
            body[field] = read_text(v)
    if a.project is not None:
        body["projectId"] = a.project
    if a.parent is not None:
        body["parentId"] = a.parent
    if a.no_parent:
        body["parentId"] = 0  # 0 = make top-level
    if a.status:
        check_status(a.status)
        body["status"] = a.status
    if not body:
        raise ApiError("nothing to change; pass at least one of --title/--description/--category/--owner/--project/--parent/--no-parent/--status")
    card = call("PUT", f"/api/cards/{a.id}", body)
    print(json.dumps(card, indent=2)) if a.json else print("edited " + card_line(card))


def cmd_delete(a):
    if not a.yes:
        raise ApiError("refusing to delete without --yes (deleting a card is permanent)")
    call("DELETE", f"/api/cards/{a.id}")
    print(f"deleted card #{a.id}")


def build_parser():
    p = argparse.ArgumentParser(description="Agent Kanban API client", epilog=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    p.add_argument("--json", action="store_true", help="print raw JSON instead of a summary")
    sub = p.add_subparsers(dest="command", required=True, metavar="command")

    def add(name, fn, help_):
        sp = sub.add_parser(name, help=help_)
        sp.set_defaults(fn=fn)
        return sp

    add("health", cmd_health, "check that the API is reachable")
    add("projects", cmd_projects, "list projects and their IDs")

    sp = add("cards", cmd_cards, "list cards, optionally filtered")
    sp.add_argument("--project", type=int)
    sp.add_argument("--status", choices=STATUSES)
    sp.add_argument("--owner")
    sp.add_argument("--category")
    sp.add_argument("--open", action="store_true", help="only outstanding cards (leave out done and cancel)")

    sp = add("show", cmd_show, "show one card with comments and history")
    sp.add_argument("id", type=int)

    sp = add("categories", cmd_categories, "list a project's categories with their cards")
    sp.add_argument("project", type=int, nargs="?", help="project ID (default: $KANBAN_PROJECT or PROJECTS.md)")

    sp = add("summary", cmd_summary, "show a project's (or with --all the whole board's) summary and suggested priorities")
    sp.add_argument("project", type=int, nargs="?", help="project ID (default: $KANBAN_PROJECT or PROJECTS.md)")
    sp.add_argument("--all", action="store_true", help="the board-wide briefing covering all projects")

    sp = add("summarize", cmd_summarize, "write a project's summary and/or suggested priorities (markdown, for humans)")
    sp.add_argument("project", type=int, nargs="?", help="project ID (default: $KANBAN_PROJECT or PROJECTS.md)")
    sp.add_argument("--all", action="store_true", help="the board-wide briefing covering all projects")
    sp.add_argument("--summary", help="markdown text, @file, or - to read stdin")
    sp.add_argument("--priorities", help="markdown text, @file, or - to read stdin")
    sp.add_argument("--author", default=OWNER)

    sp = add("create", cmd_create, "create a card (starts in backlog unless --status given)")
    sp.add_argument("--project", type=int, help="project ID (see `projects`); defaults to $KANBAN_PROJECT or PROJECTS.md, or the parent's")
    sp.add_argument("--parent", type=int, help="make this a child of card ID (one level only; same project)")
    sp.add_argument("--title", required=True, help="short heading")
    sp.add_argument("--description", required=True, help="longer text, or - to read stdin")
    sp.add_argument("--owner", default=OWNER)
    sp.add_argument("--category", help="free-form; reuse existing names (see `categories`)")
    sp.add_argument("--status", choices=STATUSES)

    sp = add("status", cmd_status, "move a card to another status")
    sp.add_argument("id", type=int)
    sp.add_argument("status", choices=STATUSES)

    sp = add("comment", cmd_comment, "add a comment to a card")
    sp.add_argument("id", type=int)
    sp.add_argument("text", help="comment text, or - to read stdin")
    sp.add_argument("--author", default=OWNER)

    sp = add("ask", cmd_ask, "ask a human for feedback: add a comment and move the card to needs-feedback")
    sp.add_argument("id", type=int)
    sp.add_argument("text", help="what you need, or - to read stdin")
    sp.add_argument("--author", default=OWNER)

    sp = add("wait", cmd_wait, "wait until a needs-feedback card is answered (exit code 2 on timeout)")
    sp.add_argument("id", type=int)
    sp.add_argument("--timeout", type=int, default=120, help="seconds to wait (default 120)")
    sp.add_argument("--interval", type=float, default=3, help="seconds between checks (default 3)")

    sp = add("edit", cmd_edit, "change fields of a card (only the given fields change)")
    sp.add_argument("id", type=int)
    for f in ("title", "description", "category", "owner"):
        sp.add_argument(f"--{f}", help="blank value clears category/title" if f in ("title", "category") else None)
    sp.add_argument("--project", type=int, help="move to another project")
    sp.add_argument("--parent", type=int, help="make this a child of card ID (one level only; same project)")
    sp.add_argument("--no-parent", action="store_true", help="turn a child back into a top-level card")
    sp.add_argument("--status", choices=STATUSES)

    sp = add("delete", cmd_delete, "delete a card permanently")
    sp.add_argument("id", type=int)
    sp.add_argument("--yes", action="store_true", help="confirm the deletion")
    return p


def main():
    args = build_parser().parse_args()
    try:
        args.fn(args)
    except ApiError as e:
        print(f"error: {e}", file=sys.stderr)
        sys.exit(1)


if __name__ == "__main__":
    main()
