# Database Persistence in Agent Kanban

## Overview

The Agent Kanban system now supports persistent data storage between application restarts. Previously, the application used an in-memory H2 database which lost all data when the application was stopped.

## Changes Made

1. **Database Storage Type**: Changed from in-memory (`jdbc:h2:mem:testdb`) to file-based storage (`jdbc:h2:file:./data/agentkanban-db`)

2. **Schema Management**: Modified `spring.jpa.hibernate.ddl-auto` from `create-drop` to `update` so that database schema is preserved and updated rather than recreated on each startup

3. **Data Directory**: The system will now store database files in the `data/` directory within the project root, ensuring data persists between restarts

## How It Works

- When the application starts, it looks for an existing database file in `./data/agentkanban-db.mv.db`
- If found, it loads the existing data
- If not found, it creates a new database and initializes it with any existing schema
- All CRUD operations performed during runtime are saved to this file
- Data persists between application restarts

## Technical Details

### File Location
The actual database files will be stored in:
```
./data/agentkanban-db.mv.db
./data/agentkanban-db.trace.db
```

### Persistence Configuration
```properties
spring.datasource.url=jdbc:h2:file:./data/agentkanban-db
spring.jpa.hibernate.ddl-auto=update
```

## Maintenance

The database files are automatically managed by H2. No manual database cleanup is required, but you can manually delete the `data/` directory to reset all data if needed.

## Data Security Note

As with any file-based storage, ensure appropriate permissions are set on your file system for the `data/` directory to protect sensitive data.