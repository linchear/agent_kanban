#!/usr/bin/env bash
# Full card lifecycle with plain curl + jq. Usage: curl_workflow.sh [project-id]
set -euo pipefail
API="${KANBAN_URL:-http://localhost:8080}"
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
