package com.agentkanban.dto;

import java.time.LocalDateTime;

public class CommentDTO {
    private Long id;
    private String author;
    private String content;
    private LocalDateTime createdAt;
    private Long cardId;

    // Constructors
    public CommentDTO() {}
    
    public CommentDTO(Long id, String author, String content, LocalDateTime createdAt, Long cardId) {
        this.id = id;
        this.author = author;
        this.content = content;
        this.createdAt = createdAt;
        this.cardId = cardId;
    }

    // Getters and Setters
    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public String getAuthor() {
        return author;
    }

    public void setAuthor(String author) {
        this.author = author;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public Long getCardId() {
        return cardId;
    }

    public void setCardId(Long cardId) {
        this.cardId = cardId;
    }
}