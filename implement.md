# Implementation Plan: Agent Kanban System

## Overview
This document outlines the implementation plan for a Kanban board system designed to be readable by agents. The system will consist of a Spring Boot backend with HTTP API, H2 database persistence, and a React/Next.js frontend.

## Backend Implementation

### 1. Project Structure
```
src/
├── main/
│   ├── java/
│   │   └── com/
│   │       └── agentkanban/
│   │           ├── AgentKanbanApplication.java
│   │           ├── model/
│   │           │   ├── Card.java
│   │           │   ├── Comment.java
│   │           │   └── History.java
│   │           ├── repository/
│   │           │   ├── CardRepository.java
│   │           │   └── CommentRepository.java
│   │           ├── service/
│   │           │   ├── CardService.java
│   │           │   └── AgentService.java
│   │           ├── controller/
│   │           │   ├── CardController.java
│   │           │   └── AgentController.java
│   │           └── config/
│   │               └── WebConfig.java
│   └── resources/
│       ├── application.properties
│       └── data.sql
```

### 2. Data Models

#### Card Entity
```java
@Entity
public class Card {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String owner;
    private String description;
    private String status; // backlog, todo, in-progress, done, cancel
    
    @ManyToOne
    @JoinColumn(name = "parent_id")
    private Card parent;
    
    @OneToMany(mappedBy = "card", cascade = CascadeType.ALL)
    private List<Comment> comments;
    
    @OneToMany(mappedBy = "card", cascade = CascadeType.ALL)
    private List<History> history;
    
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
}
```

#### Comment Entity
```java
@Entity
public class Comment {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String author;
    private String content;
    private LocalDateTime createdAt;
    
    @ManyToOne
    @JoinColumn(name = "card_id")
    private Card card;
}
```

#### History Entity
```java
@Entity
public class History {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String action;
    private String oldValue;
    private String newValue;
    private LocalDateTime timestamp;
    
    @ManyToOne
    @JoinColumn(name = "card_id")
    private Card card;
}
```

### 3. Repository Layer

#### CardRepository
```java
public interface CardRepository extends JpaRepository<Card, Long> {
    List<Card> findByStatus(String status);
    List<Card> findByOwner(String owner);
    List<Card> findByParent(Card parent);
}
```

### 4. Service Layer

#### CardService
- Create card with owner and description
- Update card status 
- Add comments to cards
- Get all cards by status or owner
- Update child cards when parent status changes
- Archive completed tasks

#### AgentService  
- Provide agent skill that describes how to interact with the board
- Expose methods for agents to perform operations via HTTP API

### 5. Controller Layer

#### CardController
```
GET /cards - Get all cards
GET /cards/{id} - Get a specific card
POST /cards - Create a new card
PUT /cards/{id} - Update a card
DELETE /cards/{id} - Delete a card
POST /cards/{id}/comments - Add comment to card
GET /cards/{id}/comments - Get comments for card
```

#### AgentController
- Exposes REST endpoints that agents can use to interact with the system

### 6. API Endpoints

```
# Card Operations
GET    /api/cards                     # Get all cards
GET    /api/cards/{id}                # Get specific card
POST   /api/cards                     # Create new card
PUT    /api/cards/{id}                # Update card status or details
DELETE /api/cards/{id}                # Delete card

# Comment Operations  
POST   /api/cards/{id}/comments       # Add comment to card
GET    /api/cards/{id}/comments       # Get all comments for a card

# Status Operations
PUT    /api/cards/{id}/status         # Update card status
GET    /api/cards/status/{status}     # Get cards by status

# Parent-Child Relationships
GET    /api/cards/children/{parentId} # Get sub-tasks of parent task
```

## Frontend Implementation (React/Next.js)

### 1. Component Structure
```
components/
├── KanbanBoard.jsx
├── Card.jsx
├── Column.jsx
├── CommentBox.jsx
├── StatusSelector.jsx
└── AgentInteractionPanel.jsx
```

### 2. Features
- Drag and drop functionality
- Real-time card updates
- Status change UI
- Commenting system
- Agent interaction panel

## Data Persistence

### Database Schema (H2)
- CARDS table with id, owner, description, status, parent_id, created_at, updated_at
- COMMENTS table with id, card_id, author, content, created_at  
- HISTORY table with id, card_id, action, old_value, new_value, timestamp

## Agent Skill Integration

### Agent Skill Definition
- Skill that describes how to interact with the Kanban board
- Provides available operations:
  - Create cards
  - Update card status
  - Add comments
  - Query cards by various criteria
  - View history of a card

## Implementation Steps

1. Setup Spring Boot project with dependencies (Spring Web, JPA, H2)
2. Create data models and repositories  
3. Implement service layer logic for business rules
4. Create REST endpoints for API access
5. Develop frontend React components
6. Implement agent integration and skill definition
7. Add testing (unit tests, integration tests)
8. Deploy application

## Technology Stack
- Backend: Spring Boot, Java 17+, H2 Database, JPA
- Frontend: React.js + Next.js 
- API: RESTful HTTP API
- Deployment: Containerized with Docker

## Security Considerations
- API authentication and authorization for agent interactions
- Data validation on all inputs
- Protection against SQL injection (using JPA/Hibernate)