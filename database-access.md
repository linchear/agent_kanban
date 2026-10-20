# Accessing the Persistent Database

The Agent Kanban system now uses a file-based H2 database for persistent storage. Here's how to access and manage it:

## Database Location

The database files are stored in the `data/` directory:
- `./data/agentkanban-db.mv.db` - Main database file  
- `./data/agentkanban-db.trace.db` - Trace log file

## H2 Console Access

An H2 console is available at:
http://localhost:8080/h2-console

To access the console:
1. Open your web browser and navigate to http://localhost:8080/h2-console
2. Fill in the connection details:
   - Driver Class: `org.h2.Driver`
   - JDBC URL: `jdbc:h2:file:./data/agentkanban-db`
   - User Name: `sa` (default)
   - Password: (leave empty)

## Database Persistence

The database is now persistent across application restarts:
- Data added during runtime will be saved to disk
- Data persists between application startup and shutdown
- To reset all data, simply delete the `data/` directory

## Verifying Persistence

To verify persistence works correctly:
1. Add a few projects or cards through the web interface
2. Stop the application (Ctrl+C)
3. Restart the application (`mvn spring-boot:run -DskipTests`)
4. Check that your data is still present