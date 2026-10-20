package com.agentkanban.controller;

import com.agentkanban.dto.CardDTO;
import com.agentkanban.dto.CommentDTO;
import com.agentkanban.dto.CategoryDTO;
import com.agentkanban.model.Comment;
import com.agentkanban.service.AgentService;
import com.agentkanban.util.DTOMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;

@RestController
@CrossOrigin(origins = "*")
public class AgentController {
    
    @Autowired
    private AgentService agentService;
    
    // Get agent operations description
    @GetMapping("/api/agent/operations")
    public ResponseEntity<String> getAgentOperations() {
        return ResponseEntity.ok(agentService.getAgentOperations());
    }
    
    // Get a project's categories with the cards in each (agent operation)
    @GetMapping("/api/agent/projects/{projectId}/categories")
    public ResponseEntity<List<CategoryDTO>> getProjectCategories(@PathVariable Long projectId) {
        try {
            return ResponseEntity.ok(agentService.getProjectCategories(projectId));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Create a new card (agent operation)
    @PostMapping("/api/agent/cards")
    public ResponseEntity<CardDTO> createCard(@RequestBody CardDTO card) {
        CardDTO createdCard = agentService.createCard(card.getTitle(), card.getOwner(), card.getDescription(), card.getProjectId(), card.getCategory(), card.getParentId());
        return ResponseEntity.ok(createdCard);
    }
    
    // Update card status (agent operation)
    @PutMapping("/api/agent/cards/{id}/status")
    public ResponseEntity<CardDTO> updateCardStatus(@PathVariable Long id, @RequestBody String status) {
        try {
            CardDTO updatedCard = agentService.updateCardStatus(id, status);
            return ResponseEntity.ok(updatedCard);
        } catch (IllegalArgumentException e) {
            return ResponseEntity.badRequest().build();
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Add comment to card (agent operation)
    @PostMapping("/api/agent/cards/{id}/comments")
    public ResponseEntity<CommentDTO> addComment(@PathVariable Long id, @RequestBody Comment comment) {
        try {
            Comment addedComment = agentService.addComment(id, comment.getAuthor(), comment.getContent());
            return ResponseEntity.ok(DTOMapper.toCommentDTO(addedComment));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Get cards by status (agent operation)
    @GetMapping("/api/agent/cards/status/{status}")
    public List<CardDTO> getCardsByStatus(@PathVariable String status) {
        return agentService.getCardsByStatus(status);
    }
    
    // Get cards by owner (agent operation)
    @GetMapping("/api/agent/cards/owner/{owner}")
    public List<CardDTO> getCardsByOwner(@PathVariable String owner) {
        return agentService.getCardsByOwner(owner);
    }
    
    // Get child cards (agent operation)
    @GetMapping("/api/agent/cards/{id}/children")
    public List<CardDTO> getChildCards(@PathVariable Long id) {
        return agentService.getChildCards(id);
    }
    
    // Get card details (agent operation)
    @GetMapping("/api/agent/cards/{id}")
    public ResponseEntity<CardDTO> getCardDetails(@PathVariable Long id) {
        try {
            CardDTO card = agentService.getCardDetails(id);
            return ResponseEntity.ok(card);
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
}