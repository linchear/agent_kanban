# Agent Kanban

## Overview
a kanban board designed to be readable by agents doing work.

## Cards
cards are what tracks who is working on what.
cards properties are:
- id, unique of the card
- owner, who created it
- description, description of the work
- comments, comments that can be added by agents
  - comments have an author
  - date created
- history, an audit history of the card
- status - status of the card (backlog, todo, in-progress, done, cancel)
  - backlog - list of items unusre of work to be done
  - todo - work that must be done
  - in-progress - work that is on going
  - done - completed
  - cancel - won't do
- parent_id - if this is a sub-task, this is the id of the parent card 
  - if the parent task is done or cancel, the all sub-tasks are marked the same
  - if the parent is backlog, all sub-tasks are backlog

## Agents
- a SKILL is created to describe how to interact with this board
- agents only interact via the HTTP API
    
## Backend
- the application is a spring framework, springboot webapp
- the API is an HTTP API
- the data is persisted via h2 JPA

## FrontEnd
- front end is reactjs/nextjs webapp -- for the human's benefit