package com.agentkanban.service;

import com.agentkanban.dto.CardDTO;
import com.agentkanban.dto.CategoryDTO;
import com.agentkanban.model.Card;
import com.agentkanban.model.Comment;
import com.agentkanban.model.History;
import com.agentkanban.model.Project;
import com.agentkanban.repository.CardRepository;
import com.agentkanban.repository.CommentRepository;
import com.agentkanban.repository.ProjectRepository;
import com.agentkanban.util.DTOMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class CardService {
    
    @Autowired
    private CardRepository cardRepository;
    
    @Autowired
    private CommentRepository commentRepository;
    
    @Autowired
    private ProjectRepository projectRepository;
    
    public List<CardDTO> getAllCards() {
        return cardRepository.findAll().stream()
                .map(DTOMapper::toCardDTO)
                .collect(Collectors.toList());
    }
    
    /**
     * All cards, optionally filtered. Every filter is optional and they combine with AND.
     * A card without a status counts as "backlog"; category and owner match ignoring case.
     */
    public List<CardDTO> searchCards(Long projectId, String status, String owner, String category) {
        return searchCards(projectId, status, owner, category, false);
    }
    
    /** As above; with openOnly, finished cards (done, cancel) are left out. */
    public List<CardDTO> searchCards(Long projectId, String status, String owner, String category, boolean openOnly) {
        return getAllCards().stream()
                .filter(c -> !openOnly || !("done".equals(c.getStatus()) || "cancel".equals(c.getStatus())))
                .filter(c -> projectId == null || projectId.equals(c.getProjectId()))
                .filter(c -> status == null || status.equals(c.getStatus() == null ? "backlog" : c.getStatus()))
                .filter(c -> owner == null || owner.equalsIgnoreCase(c.getOwner()))
                .filter(c -> category == null || category.equalsIgnoreCase(c.getCategory()))
                .collect(Collectors.toList());
    }
    
    public Optional<CardDTO> getCardById(Long id) {
        return cardRepository.findById(id).map(DTOMapper::toCardDTO);
    }
    
    public CardDTO createCard(CardDTO cardDTO) {
        // Convert DTO to entity
        Card card = DTOMapper.toCard(cardDTO);
        
        // Every card must belong to an existing project (a child defaults to its parent's project)
        Long parentId = cardDTO.getParentId() != null && cardDTO.getParentId() == 0L ? null : cardDTO.getParentId();
        Long projectId = cardDTO.getProjectId();
        if (projectId == null && parentId != null) {
            projectId = cardRepository.findById(parentId)
                    .map(parent -> parent.getProject() != null ? parent.getProject().getId() : null)
                    .orElse(null);
        }
        card.setProject(requireProject(projectId));
        if (parentId != null) {
            card.setParent(requireValidParent(card, parentId));
        }
        
        // Set timestamps
        card.setCreatedAt(LocalDateTime.now());
        card.setUpdatedAt(LocalDateTime.now());
        
        // Add initial history entry
        History history = new History("created", null, card.getStatus());
        history.setCard(card);
        card.getHistory().add(history);
        
        Card savedCard = cardRepository.save(card);
        return DTOMapper.toCardDTO(savedCard);
    }
    
    public CardDTO updateCard(Long id, CardDTO cardDetails) {
        Card card = cardRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Card not found with id: " + id));
        
        // Update only the properties that were supplied
        if (cardDetails.getOwner() != null) {
            card.setOwner(cardDetails.getOwner());
        }
        if (cardDetails.getTitle() != null) {
            card.setTitle(DTOMapper.normalizeText(cardDetails.getTitle()));
        }
        if (cardDetails.getDescription() != null) {
            card.setDescription(cardDetails.getDescription());
        }
        
        // A card can be moved to another project, but can never end up without one
        Long projectId = cardDetails.getProjectId() != null
                ? cardDetails.getProjectId()
                : (card.getProject() != null ? card.getProject().getId() : null);
        boolean projectChanged = card.getProject() == null || !card.getProject().getId().equals(projectId);
        card.setProject(requireProject(projectId));
        
        // parentId: null = unchanged, 0 = make top-level, otherwise = make a child of that card
        Long parentId = cardDetails.getParentId();
        if (parentId != null && parentId == 0L) {
            card.setParent(null);
        } else if (parentId != null) {
            card.setParent(requireValidParent(card, parentId));
        } else if (projectChanged && card.getParent() != null) {
            throw new IllegalArgumentException(
                    "A child card must stay in its parent's project; remove its parent first (parentId 0)");
        }
        if (projectChanged && !cardRepository.findByParent(card).isEmpty()) {
            throw new IllegalArgumentException("A card with children cannot be moved to another project");
        }
        
        // null leaves the category unchanged; a blank value clears it
        if (cardDetails.getCategory() != null) {
            card.setCategory(DTOMapper.normalizeText(cardDetails.getCategory()));
        }
        
        // If status changes, add to history and handle parent-child relationships
        String newStatus = cardDetails.getStatus();
        if (newStatus != null && !Objects.equals(card.getStatus(), newStatus)) {
            History history = new History("status_changed", card.getStatus(), newStatus);
            history.setCard(card);
            card.getHistory().add(history);
            
            // Update child cards when parent status changes
            updateChildCardsStatus(card, newStatus);
            card.setStatus(newStatus);
        }
        
        card.setUpdatedAt(LocalDateTime.now());
        
        Card updatedCard = cardRepository.save(card);
        return DTOMapper.toCardDTO(updatedCard);
    }
    
    public void deleteCard(Long id) {
        Card card = cardRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Card not found with id: " + id));
        // Sub-tasks outlive their parent rather than being deleted with it
        for (Card child : cardRepository.findByParent(card)) {
            child.setParent(null);
            cardRepository.save(child);
        }
        cardRepository.delete(card);
    }
    
    /**
     * Cards form a single level: a parent has children, and a child can never have children.
     * The parent must exist, be in the same project, and itself be a top-level card.
     */
    private Card requireValidParent(Card card, Long parentId) {
        Card parent = cardRepository.findById(parentId)
                .orElseThrow(() -> new IllegalArgumentException("Parent card not found with id: " + parentId));
        if (card.getId() != null && card.getId().equals(parent.getId())) {
            throw new IllegalArgumentException("A card cannot be its own parent");
        }
        if (parent.getParent() != null) {
            throw new IllegalArgumentException(
                    "Card " + parentId + " is itself a child, and children cannot have children");
        }
        if (card.getId() != null && !cardRepository.findByParent(card).isEmpty()) {
            throw new IllegalArgumentException(
                    "This card already has children, so it cannot become a child of another card");
        }
        Long cardProject = card.getProject() != null ? card.getProject().getId() : null;
        Long parentProject = parent.getProject() != null ? parent.getProject().getId() : null;
        if (cardProject != null && !cardProject.equals(parentProject)) {
            throw new IllegalArgumentException("A child card must be in the same project as its parent");
        }
        return parent;
    }
    
    private Project requireProject(Long projectId) {
        if (projectId == null) {
            throw new IllegalArgumentException("A card must belong to a project (projectId is required)");
        }
        return projectRepository.findById(projectId)
                .orElseThrow(() -> new IllegalArgumentException("Project not found with id: " + projectId));
    }
    
    public Comment addCommentToCard(Long cardId, Comment comment) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new RuntimeException("Card not found with id: " + cardId));
        
        comment.setCard(card);
        comment.setCreatedAt(LocalDateTime.now());
        
        // Save the comment once; saving it through the card's cascade as well created duplicates
        return commentRepository.save(comment);
    }
    
    public List<Comment> getCommentsForCard(Long cardId) {
        Card card = cardRepository.findById(cardId)
                .orElseThrow(() -> new RuntimeException("Card not found with id: " + cardId));
        
        return commentRepository.findByCard(card);
    }
    
    public Comment getCommentForCard(Long cardId, Long commentId) {
        return commentRepository.findById(commentId)
                .filter(comment -> comment.getCard() != null && cardId.equals(comment.getCard().getId()))
                .orElseThrow(() -> new RuntimeException(
                        "Comment " + commentId + " not found on card " + cardId));
    }
    
    public List<CardDTO> getCardsByStatus(String status) {
        return cardRepository.findByStatus(status).stream()
                .map(DTOMapper::toCardDTO)
                .collect(Collectors.toList());
    }
    
    public List<CardDTO> getCardsByOwner(String owner) {
        return cardRepository.findByOwner(owner).stream()
                .map(DTOMapper::toCardDTO)
                .collect(Collectors.toList());
    }
    
    /**
     * Groups a project's cards by category. Named categories come first in
     * alphabetical order; cards without a category are grouped last under a null category.
     */
    public List<CategoryDTO> getCategoriesForProject(Long projectId) {
        Project project = projectRepository.findById(projectId)
                .orElseThrow(() -> new RuntimeException("Project not found with id: " + projectId));
        
        Map<String, List<CardDTO>> byCategory = new java.util.TreeMap<>(String.CASE_INSENSITIVE_ORDER);
        List<CardDTO> uncategorised = new ArrayList<>();
        for (Card card : cardRepository.findByProject(project)) {
            CardDTO dto = DTOMapper.toCardDTO(card);
            if (card.getCategory() == null) {
                uncategorised.add(dto);
            } else {
                byCategory.computeIfAbsent(card.getCategory(), k -> new ArrayList<>()).add(dto);
            }
        }
        
        List<CategoryDTO> result = new ArrayList<>();
        byCategory.forEach((name, cards) -> result.add(new CategoryDTO(name, cards)));
        if (!uncategorised.isEmpty()) {
            result.add(new CategoryDTO(null, uncategorised));
        }
        return result;
    }
    
    public List<CardDTO> getChildCards(Long parentId) {
        return cardRepository.findByParentId(parentId).stream()
                .map(DTOMapper::toCardDTO)
                .collect(Collectors.toList());
    }
    
    private void updateChildCardsStatus(Card parent, String newStatus) {
        // If parent is done or cancelled, set all child tasks to same status
        if ("done".equals(newStatus) || "cancel".equals(newStatus)) {
            List<Card> children = cardRepository.findByParent(parent);
            for (Card child : children) {
                child.setStatus(newStatus);
                child.setUpdatedAt(LocalDateTime.now());
                
                // Add to history
                History history = new History("parent_status_changed", child.getStatus(), newStatus);
                history.setCard(child);
                child.getHistory().add(history);
                
                cardRepository.save(child);
            }
        }
        // If parent is backlog, set all child tasks to backlog as well
        else if ("backlog".equals(newStatus)) {
            List<Card> children = cardRepository.findByParent(parent);
            for (Card child : children) {
                child.setStatus("backlog");
                child.setUpdatedAt(LocalDateTime.now());
                
                // Add to history
                History history = new History("parent_status_changed", child.getStatus(), "backlog");
                history.setCard(child);
                child.getHistory().add(history);
                
                cardRepository.save(child);
            }
        }
    }
}