#!/usr/bin/env bash
# Start the Agent Kanban backend in the background if it is not already running.
#
# Usage: start-backend.sh [--dry-run] [project-root]   (log: <project-root>/target/backend.log)
#
# The project root is the Agent Kanban repo (the one with pom.xml). It is taken from, in order: the
# argument, $KANBAN_HOME, the repo this skill lives in, then ~/devel/agent_kanban. Copies of this skill in
# other repos (for example the space game) therefore start the backend from the Agent Kanban repo.
set -euo pipefail

DRY_RUN=0
if [ "${1:-}" = "--dry-run" ]; then
  DRY_RUN=1
  shift
fi

URL="${KANBAN_URL:-http://localhost:8080}"
HERE="$(cd "$(dirname "$0")" && pwd)"
ROOT="${1:-${KANBAN_HOME:-$(cd "$HERE/../../../.." && pwd)}}"
if [ ! -f "$ROOT/pom.xml" ] || ! grep -q "agent-kanban" "$ROOT/pom.xml"; then
  ROOT="$HOME/devel/agent_kanban"
fi
if [ ! -f "$ROOT/pom.xml" ]; then
  echo "Cannot find the Agent Kanban project. Pass its path or set KANBAN_HOME." >&2
  exit 1
fi

if curl -fs -o /dev/null "$URL/api/projects"; then
  echo "Backend already running at $URL"
  exit 0
fi

if [ "$DRY_RUN" = 1 ]; then
  echo "Would start the backend with: (cd $ROOT && mvn -q spring-boot:run)"
  exit 0
fi

cd "$ROOT"
mkdir -p target
nohup mvn -q spring-boot:run > target/backend.log 2>&1 &
echo "Starting backend (pid $!), log: $ROOT/target/backend.log"

for _ in $(seq 1 60); do
  if curl -fs -o /dev/null "$URL/api/projects"; then
    echo "Backend is up at $URL"
    exit 0
  fi
  sleep 1
done
echo "Backend did not come up within 60s; see $ROOT/target/backend.log" >&2
exit 1
