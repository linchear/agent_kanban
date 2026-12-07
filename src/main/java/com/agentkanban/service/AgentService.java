package com.agentkanban.service;

import com.agentkanban.dto.CardDTO;
import com.agentkanban.dto.CategoryDTO;
import com.agentkanban.model.Card;
import com.agentkanban.model.Comment;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
public class AgentService {
    
    @Autowired
    private CardService cardService;
    
    /**
     * Get all available operations for agents
     * @return A description of available agent operations
     */
    public String getAgentOperations() {
        return """
            Agent Operations:
            - createCard(title, owner, description, projectId, category, parentId) - Create a new card in a project (projectId is required; parentId optional, one level of nesting only)
            - updateCardStatus(cardId, status) - Update status of existing card
            - addComment(cardId, author, content) - Add comment to a card  
            - getCardsByStatus(status) - Get cards filtered by status
            - getCardsByOwner(owner) - Get cards assigned to an owner
            - getChildCards(parentId) - Get all sub-tasks of a parent card
            - setCategory via createCard/updateCard - cards carry a free-form category
            - getProjectCategories(projectId) - Get a project's categories with the cards in each
            - getProjectSummary(projectId) - GET /api/projects/{id}/summary: the summary and suggested priorities shown to humans above the board
            - setProjectSummary(projectId, summary, priorities, author) - PUT /api/projects/{id}/summary: write them (markdown; only the fields sent change)
            - getBoardSummary() / setBoardSummary(summary, priorities, author) - GET/PUT /api/summary: the same for the whole board (all projects), shown when "All projects" is selected
            - getOpenCards(projectId) - GET /api/cards?projectId={id}&open=true: outstanding cards (not done or cancelled)
            - Add ?format=llm to any GET (or write) request for compact plain text instead of JSON
            - getCardDetails(cardId) - Get full details of a card
            """;
    }
    
    /**
     * Create a new card
     * @param owner The owner of the card
     * @param description Description of the work item
     * @param projectId The project the card belongs to (required)
     * @return Created card
     */
    public CardDTO createCard(String owner, String description, Long projectId) {
        return createCard(null, owner, description, projectId, null);
    }
    
    /**
     * Create a new card with an optional title and free-form category
     */
    public CardDTO createCard(String title, String owner, String description, Long projectId, String category) {
        return createCard(title, owner, description, projectId, category, null);
    }
    
    /**
     * Create a card, optionally as a child of an existing top-level card in the same project
     * (children cannot have children)
     */
    public CardDTO createCard(String title, String owner, String description, Long projectId, String category, Long parentId) {
        CardDTO card = new CardDTO();
        card.setParentId(parentId);
        card.setTitle(title);
        card.setOwner(owner);
        card.setDescription(description);
        card.setProjectId(projectId);
        card.setCategory(category);
        card.setStatus("backlog");  // Default status for new cards
        return cardService.createCard(card);
    }
    
    /**
     * Update the status of a card
     * @param cardId The ID of the card to update
     * @param status The new status
     * @return Updated card
     */
    public CardDTO updateCardStatus(Long cardId, String status) {
        // Verify status is valid
        String[] validStatuses = {"needs-feedback", "backlog", "todo", "in-progress", "done", "cancel"};
        boolean isValid = false;
        for (String validStatus : validStatuses) {
            if (validStatus.equals(status)) {
                isValid = true;
                break;
            }
        }
        
        if (!isValid) {
            throw new IllegalArgumentException("Invalid status: " + status);
        }
        
        CardDTO card = new CardDTO();
        card.setStatus(status);
        
        return cardService.updateCard(cardId, card);
    }
    
    /**
     * Add a comment to a card
     * @param cardId The card ID
     * @param author The comment author
     * @param content The comment content
     * @return Created comment
     */
    public Comment addComment(Long cardId, String author, String content) {
        Comment comment = new Comment(author, content);
        return cardService.addCommentToCard(cardId, comment);
    }
    
    /**
     * Get cards by status
     * @param status The status to filter by
     * @return List of cards with the specified status
     */
    public List<CardDTO> getCardsByStatus(String status) {
        return cardService.getCardsByStatus(status);
    }
    
    /**
     * Get cards assigned to an owner
     * @param owner The owner name
     * @return List of cards assigned to that owner
     */
    public List<CardDTO> getCardsByOwner(String owner) {
        return cardService.getCardsByOwner(owner);
    }
    
    /**
     * Get child cards for a parent task
     * @param parentId The parent card ID
     * @return List of child cards
     */
    public List<CardDTO> getChildCards(Long parentId) {
        return cardService.getChildCards(parentId);
    }
    
    /**
     * Get a project's categories, each with the cards in that category
     */
    public List<CategoryDTO> getProjectCategories(Long projectId) {
        return cardService.getCategoriesForProject(projectId);
    }
    
    /**
     * Get full details of a card
     * @param cardId The card ID
     * @return Card details
     */
    public CardDTO getCardDetails(Long cardId) {
        return cardService.getCardById(cardId)
                .orElseThrow(() -> new RuntimeException("Card not found with id: " + cardId));
    }
}