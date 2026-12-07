#!/usr/bin/env bash
# Start a *local* Agent Kanban backend in the background if it is not already running.
#
# The board is normally hosted at http://hermes:3000 and needs no starting: with KANBAN_URL unset or
# pointing at another machine, this script only reports whether that server answers. To run a local
# backend instead, set KANBAN_URL=http://localhost:8080 for this script and for kanban.py.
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

URL="${KANBAN_URL:-http://hermes:3000}"
URL="${URL%/}"
case "$URL" in
  http://localhost*|http://127.0.0.1*|http://\[::1\]*) ;;
  *)
    if curl -fs -m 10 -o /dev/null "$URL/api/projects"; then
      echo "Board is hosted at $URL and is up; nothing to start"
      exit 0
    fi
    echo "The hosted board at $URL is not answering (it may be restarting; retry in a minute)." >&2
    echo "For a local backend instead: KANBAN_URL=http://localhost:8080 $0" >&2
    exit 1
    ;;
esac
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
