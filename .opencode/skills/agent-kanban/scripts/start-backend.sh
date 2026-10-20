#!/usr/bin/env bash
# Start the Agent Kanban backend in the background if it is not already running.
# Usage: start-backend.sh [project-root]   (log: <project-root>/target/backend.log)
set -euo pipefail
ROOT="${1:-$(cd "$(dirname "$0")/../../../.." && pwd)}"
URL="${KANBAN_URL:-http://localhost:8080}"

if curl -fs -o /dev/null "$URL/api/projects"; then
  echo "Backend already running at $URL"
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
