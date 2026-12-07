package com.agentkanban.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.List;

@Entity
@Table(name = "projects")
public class Project {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;
    
    private String name;
    @Column(length = 2000)
    private String description;
    private LocalDateTime createdAt;
    private LocalDateTime updatedAt;
    
    // Briefing for the human reader, written by agents: markdown shown above the project's board
    @Column(length = 10000)
    private String summary;
    @Column(length = 10000)
    private String priorities;
    private String summaryAuthor;
    private LocalDateTime summaryUpdatedAt;
    
    @OneToMany(mappedBy = "project", cascade = CascadeType.ALL, fetch = FetchType.LAZY)
    private List<Card> cards;
    
    // Constructors
    public Project() {}
    
    public Project(String name, String description) {
        this.name = name;
        this.description = description;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }
    
    // Getters and Setters
    public Long getId() {
        return id;
    }
    
    public void setId(Long id) {
        this.id = id;
    }
    
    public String getName() {
        return name;
    }
    
    public void setName(String name) {
        this.name = name;
    }
    
    public String getDescription() {
        return description;
    }
    
    public void setDescription(String description) {
        this.description = description;
    }
    
    public LocalDateTime getCreatedAt() {
        return createdAt;
    }
    
    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }
    
    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }
    
    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
    
    public String getSummary() {
        return summary;
    }
    
    public void setSummary(String summary) {
        this.summary = summary;
    }
    
    public String getPriorities() {
        return priorities;
    }
    
    public void setPriorities(String priorities) {
        this.priorities = priorities;
    }
    
    public String getSummaryAuthor() {
        return summaryAuthor;
    }
    
    public void setSummaryAuthor(String summaryAuthor) {
        this.summaryAuthor = summaryAuthor;
    }
    
    public LocalDateTime getSummaryUpdatedAt() {
        return summaryUpdatedAt;
    }
    
    public void setSummaryUpdatedAt(LocalDateTime summaryUpdatedAt) {
        this.summaryUpdatedAt = summaryUpdatedAt;
    }
    
    public List<Card> getCards() {
        return cards;
    }
    
    public void setCards(List<Card> cards) {
        this.cards = cards;
    }
}