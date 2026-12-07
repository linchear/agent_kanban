package com.agentkanban.controller;

import com.agentkanban.dto.CardDTO;
import com.agentkanban.dto.CommentDTO;
import com.agentkanban.model.Comment;
import com.agentkanban.service.CardService;
import com.agentkanban.util.DTOMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/cards")
@CrossOrigin(origins = "*")
public class CardController {
    
    @Autowired
    private CardService cardService;
    
    // Get all cards, optionally filtered: /api/cards?projectId=1&status=todo&owner=claude&category=docs
    // open=true leaves out finished work (done and cancel): the outstanding cards
    @GetMapping
    public List<CardDTO> getAllCards(@RequestParam(required = false) Long projectId,
                                     @RequestParam(required = false) String status,
                                     @RequestParam(required = false) String owner,
                                     @RequestParam(required = false) String category,
                                     @RequestParam(required = false, defaultValue = "false") boolean open) {
        return cardService.searchCards(projectId, status, owner, category, open);
    }
    
    // Get card by ID
    @GetMapping("/{id}")
    public ResponseEntity<CardDTO> getCardById(@PathVariable Long id) {
        Optional<CardDTO> card = cardService.getCardById(id);
        return card.map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }
    
    // Create new card
    @PostMapping
    public ResponseEntity<CardDTO> createCard(@RequestBody CardDTO card) {
        CardDTO createdCard = cardService.createCard(card);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdCard);
    }
    
    // Update card
    @PutMapping("/{id}")
    public ResponseEntity<CardDTO> updateCard(@PathVariable Long id, @RequestBody CardDTO cardDetails) {
        try {
            CardDTO updatedCard = cardService.updateCard(id, cardDetails);
            return ResponseEntity.ok(updatedCard);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Delete card
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteCard(@PathVariable Long id) {
        try {
            cardService.deleteCard(id);
            return ResponseEntity.noContent().build();
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Add comment to card
    @PostMapping("/{id}/comments")
    public ResponseEntity<CommentDTO> addComment(@PathVariable Long id, @RequestBody Comment comment) {
        try {
            Comment addedComment = cardService.addCommentToCard(id, comment);
            return ResponseEntity.status(HttpStatus.CREATED).body(DTOMapper.toCommentDTO(addedComment));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Get comments for card
    @GetMapping("/{id}/comments")
    public ResponseEntity<List<CommentDTO>> getComments(@PathVariable Long id) {
        try {
            List<Comment> comments = cardService.getCommentsForCard(id);
            return ResponseEntity.ok(comments.stream().map(DTOMapper::toCommentDTO).collect(Collectors.toList()));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Get a single comment of a card
    @GetMapping("/{id}/comments/{commentId}")
    public ResponseEntity<CommentDTO> getComment(@PathVariable Long id, @PathVariable Long commentId) {
        try {
            return ResponseEntity.ok(DTOMapper.toCommentDTO(cardService.getCommentForCard(id, commentId)));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Update card status
    @PutMapping("/{id}/status")
    public ResponseEntity<CardDTO> updateCardStatus(@PathVariable Long id, @RequestBody String status) {
        try {
            CardDTO card = new CardDTO();
            card.setStatus(status);
            CardDTO updatedCard = cardService.updateCard(id, card);
            return ResponseEntity.ok(updatedCard);
        } catch (IllegalArgumentException e) {
            throw e;
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Get cards by status
    @GetMapping("/status/{status}")
    public List<CardDTO> getCardsByStatus(@PathVariable String status) {
        return cardService.getCardsByStatus(status);
    }
    
    // Get child cards (sub-tasks)
    @GetMapping("/children/{parentId}")
    public List<CardDTO> getChildCards(@PathVariable Long parentId) {
        return cardService.getChildCards(parentId);
    }
}