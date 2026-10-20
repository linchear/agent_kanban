#!/usr/bin/env python3
"""Minimal Kanban API usage from Python (standard library only)."""
import json
import os
import urllib.error
import urllib.request

API = os.environ.get("KANBAN_URL", "http://localhost:8080")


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
