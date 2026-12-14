# Agent Kanban System

## Overview
This is a Spring Boot + Next.js based Kanban board system that supports project-based task management with special consideration for agent integration.

## Screenshots

The screenshots use made-up demo data.

**Board, light and dark.** Each project shows an agent-written Summary and Suggested Priorities above the lanes.

![Board in light mode](docs/screenshots/board-light.png)
![Board in dark mode](docs/screenshots/board-dark.png)

**A card in the Needs Feedback lane**, with the agent's question for a human:

![Card waiting for feedback](docs/screenshots/card-needs-feedback.png)

**Projects:**

![Projects](docs/screenshots/projects.png)

## MCP Server

The backend is also a [Model Context Protocol](https://modelcontextprotocol.io) server, so MCP clients (Claude Code, Claude Desktop, other agents) can use the board without the `kanban.py` helper. It speaks the stateless "Streamable HTTP" transport at `POST /mcp`, on the same host as the API (`http://<board-host>:3000/mcp` through the frontend, or the backend's own port).

```bash
# Claude Code
claude mcp add --transport http agent-kanban http://<board-host>:3000/mcp
```

| Tool | Purpose |
|---|---|
| `list_projects` | Find the project's ID (call this first) |
| `list_cards` | List cards; filter by project, status, owner, category, or `openOnly` |
| `get_card` | One card with its comments and history |
| `list_categories` | A project's categories with their cards |
| `create_card` | Create a card (backlog), optionally as a sub-task |
| `set_status` | Move a card between lanes |
| `add_comment` | Add a comment |
| `ask_for_feedback` | Comment and move the card to Needs Feedback; read the reply later with `get_card` |
| `get_summary` / `write_summary` | Read or write the Summary and Suggested Priorities above the board (a project's, or the whole board's) |

Results are the same compact text as `?format=llm`. There is no delete tool and no project management: those stay with humans in the web UI. Changes made over MCP show up live on open boards.

Like the REST API, the endpoint has no authentication, so keep it on a trusted network. Requests carrying a browser `Origin` header are refused unless listed in `agentkanban.mcp.allowed-origins` (comma-separated), which stops web pages from reaching it. MCP clients that are not browsers send no `Origin`.

The `agent-kanban` skill remains the better choice inside Claude Code (it carries the workflow guidance and costs no context until used); MCP is for clients that cannot run the skill's script.

## Project Structure
- **Backend**: Spring Boot application with H2 database
- **Frontend**: Next.js React application
- **Database**: H2 (file-based, persists across restarts)

## Features Implemented
1. **Core System**:
   - Project management (create, read, update, delete)
   - Card management with status tracking (backlog, todo, in-progress, done, cancel)
   - Parent-child relationships between cards
   - Human-only project management (agents reference PROJECTS.md)

2. **Agent Integration**:
   - `PROJECTS.md` - Context documentation for agents
   - `AgentSkill.md` - Complete agent documentation
   - Agent can work within projects as defined in PROJECTS.md

3. **Frontend Interface**:
   - Dashboard showing cards across all projects  
   - Project-specific views and management
   - Responsive design works on all devices

## How to Run

### Backend (Spring Boot):
```bash
cd path/to/agent_kanban
mvn spring-boot:run -DskipTests
```
- Application starts on port 8080
- H2 Console available at: http://localhost:8080/h2-console
- Database is now persisted to disk in the `data` directory

### Frontend (Next.js):
```bash
cd path/to/agent_kanban/frontend-app
npm run dev
```
- Application starts on port 3000

## API Endpoints
- `GET /api/projects` - Get all projects
- `POST /api/projects` - Create new project  
- `PUT /api/projects/{id}` - Update project
- `DELETE /api/projects/{id}` - Delete project
- `GET /api/cards` - Get all cards
- `POST /api/cards` - Create new card

## Tasks Status
The system is ready to track real development tasks. Sample tasks for the "Agent Kanban Development" project have been created in the frontend application.

## Duplicate Prevention  
System prevents duplicate project names by throwing error messages when attempting to create projects with existing names.

## Agent Integration Documentation
- `PROJECTS.md` - Lists available projects and their contexts
- `AgentSkill.md` - Explains how agents should interact with the system