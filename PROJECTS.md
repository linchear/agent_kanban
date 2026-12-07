# Project Documentation

This document contains information about projects in the Agent Kanban system.

This project name is `agent-kanban`
The project API end point is at `http://hermes:3000` (the hosted board; humans view it at `http://hermes:3000/kanban`)

## Available Projects

Project IDs are assigned by the database, so don't rely on a fixed list. Look up the current projects (and their IDs) with:

```http
GET /api/projects
```

or, with the agent-kanban skill, `kanban.py projects`.

On the hosted board (`http://hermes:3000`) as of 7 Dec 2026:

| ID | Name | Description |
|----|------|-------------|
| 1 | hockey | Strategy and turn-based hockey game built in Godot 4.7 |
| 2 | tailbreaker | Arena style action brawler game in Godot 4.7 |

There is no project for the Agent Kanban system itself on the hosted board yet, so this file sets no
default. Once a human creates one, add a line `project id: N` here: `kanban.py create` and
`kanban.py categories` use it when no project is passed. Until then, do not file this repo's work
under another project; ask which project to use.

Other repos set their own default the same way, with a `project id: N` line in a `PROJECTS.md` at
their root.

## How to Assign Cards to Projects

Every card must belong to an existing project. Set the `projectId` field (camelCase) when creating a card:

```json
{
  "title": "Add user authentication",
  "owner": "developer",
  "description": "Implement user authentication",
  "projectId": 1,
  "category": "backend"
}
```

A request without a valid `projectId` is rejected with `400`. Cards can be moved to another project later with `PUT /api/cards/{id}`.

## Agent Usage

Agents should reference this document when determining which project they are working on. The project ID identifies the specific project context for the agent's tasks.

## Adding New Projects

To add a new project via API:
```http
POST /api/projects
Content-Type: application/json

{
  "name": "New Project",
  "description": "Description of new project"
}
```

## Managing Projects

Projects are only meant to be managed by humans through the API endpoints. Agents should only read from projects and assign cards to appropriate projects. Deleting a project also deletes all of its cards.