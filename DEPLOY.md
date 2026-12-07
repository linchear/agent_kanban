# Deploying to your-server

The app runs as two Docker containers managed by `docker-compose` on your-server (`~/agent-kanban`):

| Service | Host port | Container port | Notes |
|---|---|---|---|
| backend (Spring Boot) | 8090 | 8080 | 8080 is taken by space-server on your-server |
| frontend (Next.js) | 3000 | 3000 | built with `NEXT_PUBLIC_API_URL=http://your-server:8090` |

Board data persists in `~/agent-kanban/data` (bind-mounted into the backend as `/app/data`).

## Deploy steps (from the dev machine)

```bash
# 1. Build the backend jar (requires Java 25)
mvn -q package -DskipTests

# 2. Sync sources (jar included via scp because target/ is excluded from rsync)
rsync -az --delete \
  --exclude node_modules --exclude .git --exclude .next --exclude out \
  --exclude data --exclude .idea --exclude .claude --exclude .opencode \
  --exclude .DS_Store --exclude target \
  ./ your-user@your-server:agent-kanban/
ssh your-user@your-server 'mkdir -p agent-kanban/target'
scp target/agent-kanban-*.jar your-user@your-server:agent-kanban/target/

# 3. Build and start on your-server
ssh your-user@your-server 'cd ~/agent-kanban && docker-compose build && docker-compose up -d'
```

## Verify

```bash
curl http://your-server:8090/api/projects          # backend
curl -sI http://your-server:3000 | head -1        # frontend
curl http://your-server:3000/llms.txt             # agent guide (proxied from the backend)
```

Then open http://your-server:3000/kanban in a browser (`/` is the plain-text agent guide).

## Notes

- The frontend bakes `NEXT_PUBLIC_API_URL` in at **build** time. If your-server' address or
  the API port changes, update `docker-compose.yml` (build args) and rebuild the frontend.
- Agents only need `http://your-server:3000`: the frontend serves a short plain-text guide at
  `/` and `/llms.txt` (the visual board is at `/kanban`) and proxies the whole API under `/api` (to `API_PROXY_TARGET`, a build arg),
  and board URLs answer in plain text with `?format=llm` (e.g. `/card/12?format=llm`).
  The agent-kanban skill's helper script defaults to it:
  `.claude/skills/agent-kanban/scripts/kanban.py health`.
  The guide's source is `src/main/resources/static/llms.txt`; the API is also direct on port 8090.
- The agent-kanban skill is installed for all Claude Code projects on the dev machine as a copy in
  `~/.claude/skills/agent-kanban`. After changing the skill in this repo, refresh the copy with
  `rsync -a --delete .claude/skills/agent-kanban/ ~/.claude/skills/agent-kanban/`.
- `docker-compose` on your-server is the legacy v1 (1.29.2); use `docker-compose`, not `docker compose`.
  If `up -d` fails with `KeyError: 'ContainerConfig'` after a rebuild, run `docker-compose down`
  first and then `docker-compose up -d` (board data is a bind mount and is not affected).
- The backend takes about 40 seconds to boot on your-server; until then `/api` and `/llms.txt`
  on port 3000 answer 500.
- your-server mDNS connections can be flaky; retry on "Undefined error: 0".