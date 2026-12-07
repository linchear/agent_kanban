package com.agentkanban.util;

import com.agentkanban.dto.*;
import com.agentkanban.model.*;

import java.util.ArrayList;
import java.util.List;

public class DTOMapper {
    
    /** Trims free-form text (title, category); blank becomes null. */
    public static String normalizeText(String category) {
        if (category == null) return null;
        String trimmed = category.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }
    
    public static CardDTO toCardDTO(Card card) {
        if (card == null) return null;
        
        CardDTO dto = new CardDTO();
        dto.setId(card.getId());
        dto.setOwner(card.getOwner());
        dto.setTitle(card.getTitle());
        dto.setDescription(card.getDescription());
        dto.setStatus(card.getStatus());
        dto.setCategory(card.getCategory());
        dto.setParentId(card.getParent() != null ? card.getParent().getId() : null);
        dto.setProjectId(card.getProject() != null ? card.getProject().getId() : null);
        dto.setCreatedAt(card.getCreatedAt());
        dto.setUpdatedAt(card.getUpdatedAt());
        
        // Convert comments
        if (card.getComments() != null) {
            List<CommentDTO> commentDTOs = new ArrayList<>();
            for (Comment comment : card.getComments()) {
                commentDTOs.add(toCommentDTO(comment));
            }
            dto.setComments(commentDTOs);
        }
        
        // Convert history
        if (card.getHistory() != null) {
            List<HistoryDTO> historyDTOs = new ArrayList<>();
            for (History history : card.getHistory()) {
                historyDTOs.add(toHistoryDTO(history));
            }
            dto.setHistory(historyDTOs);
        }
        
        return dto;
    }
    
    public static Card toCard(CardDTO dto) {
        if (dto == null) return null;
        
        Card entity = new Card();
        entity.setId(dto.getId());
        entity.setOwner(dto.getOwner());
        entity.setTitle(DTOMapper.normalizeText(dto.getTitle()));
        entity.setDescription(dto.getDescription());
        entity.setStatus(dto.getStatus());
        entity.setCategory(normalizeText(dto.getCategory()));
        entity.setCreatedAt(dto.getCreatedAt());
        entity.setUpdatedAt(dto.getUpdatedAt());
        
        // Note: We won't set parent and project here as they are handled separately
        // This is just a basic conversion for creating new cards
        
        return entity;
    }
    
    public static ProjectDTO toProjectDTO(Project project) {
        if (project == null) return null;
        
        ProjectDTO dto = new ProjectDTO();
        dto.setId(project.getId());
        dto.setName(project.getName());
        dto.setDescription(project.getDescription());
        dto.setCreatedAt(project.getCreatedAt());
        dto.setUpdatedAt(project.getUpdatedAt());
        dto.setSummary(project.getSummary());
        dto.setPriorities(project.getPriorities());
        dto.setSummaryAuthor(project.getSummaryAuthor());
        dto.setSummaryUpdatedAt(project.getSummaryUpdatedAt());
        
        // Convert cards - this avoids circular reference by not including full card objects
        if (project.getCards() != null) {
            List<CardDTO> cardDTOs = new ArrayList<>();
            for (Card card : project.getCards()) {
                cardDTOs.add(toCardDTO(card));
            }
            dto.setCards(cardDTOs);
        }
        
        return dto;
    }
    
    public static ProjectSummaryDTO toProjectSummaryDTO(Project project) {
        if (project == null) return null;
        
        ProjectSummaryDTO dto = new ProjectSummaryDTO();
        dto.setProjectId(project.getId());
        dto.setProjectName(project.getName());
        dto.setSummary(project.getSummary());
        dto.setPriorities(project.getPriorities());
        dto.setAuthor(project.getSummaryAuthor());
        dto.setUpdatedAt(project.getSummaryUpdatedAt());
        return dto;
    }
    
    public static Project toProject(ProjectDTO dto) {
        if (dto == null) return null;
        
        Project entity = new Project();
        entity.setId(dto.getId());
        entity.setName(dto.getName());
        entity.setDescription(dto.getDescription());
        entity.setCreatedAt(dto.getCreatedAt());
        entity.setUpdatedAt(dto.getUpdatedAt());
        
        return entity;
    }
    
    public static CommentDTO toCommentDTO(Comment comment) {
        if (comment == null) return null;
        
        CommentDTO dto = new CommentDTO();
        dto.setId(comment.getId());
        dto.setAuthor(comment.getAuthor());
        dto.setContent(comment.getContent());
        dto.setCreatedAt(comment.getCreatedAt());
        dto.setCardId(comment.getCard() != null ? comment.getCard().getId() : null);
        
        return dto;
    }
    
    public static Comment toComment(CommentDTO dto) {
        if (dto == null) return null;
        
        Comment entity = new Comment();
        entity.setId(dto.getId());
        entity.setAuthor(dto.getAuthor());
        entity.setContent(dto.getContent());
        entity.setCreatedAt(dto.getCreatedAt());
        
        return entity;
    }
    
    public static HistoryDTO toHistoryDTO(History history) {
        if (history == null) return null;
        
        HistoryDTO dto = new HistoryDTO();
        dto.setId(history.getId());
        dto.setAction(history.getAction());
        dto.setOldValue(history.getOldValue());
        dto.setNewValue(history.getNewValue());
        dto.setTimestamp(history.getTimestamp());
        dto.setCardId(history.getCard() != null ? history.getCard().getId() : null);
        
        return dto;
    }
    
    public static History toHistory(HistoryDTO dto) {
        if (dto == null) return null;
        
        History entity = new History();
        entity.setId(dto.getId());
        entity.setAction(dto.getAction());
        entity.setOldValue(dto.getOldValue());
        entity.setNewValue(dto.getNewValue());
        entity.setTimestamp(dto.getTimestamp());
        
        return entity;
    }
}