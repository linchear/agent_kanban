package com.agentkanban.dto;

import java.time.LocalDateTime;

public class HistoryDTO {
    private Long id;
    private String action;
    private String oldValue;
    private String newValue;
    private LocalDateTime timestamp;
    private Long cardId;

    // Constructors
    public HistoryDTO() {}
    
    public HistoryDTO(Long id, String action, String oldValue, String newValue, LocalDateTime timestamp, Long cardId) {
        this.id = id;
        this.action = action;
        this.oldValue = oldValue;
        this.newValue = newValue;
        this.timestamp = timestamp;
        this.cardId = cardId;
    }

    // Getters and Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getAction() {
        return action;
    }

    public void setAction(String action) {
        this.action = action;
    }

    public String getOldValue() {
        return oldValue;
    }

    public void setOldValue(String oldValue) {
        this.oldValue = oldValue;
    }

    public String getNewValue() {
        return newValue;
    }

    public void setNewValue(String newValue) {
        this.newValue = newValue;
    }

    public LocalDateTime getTimestamp() {
        return timestamp;
    }

    public void setTimestamp(LocalDateTime timestamp) {
        this.timestamp = timestamp;
    }

    public Long getCardId() {
        return cardId;
    }

    public void setCardId(Long cardId) {
        this.cardId = cardId;
    }
}