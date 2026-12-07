package com.agentkanban.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/**
 * The briefing for the whole board (all projects together): a summary and the suggested priorities,
 * markdown written by an agent and shown to humans above the board when "All projects" is selected.
 * There is a single row, with id {@link #ID}.
 */
@Entity
@Table(name = "board_summary")
public class BoardSummary {
    public static final Long ID = 1L;

    @Id
    private Long id = ID;

    @Column(length = 10000)
    private String summary;
    @Column(length = 10000)
    private String priorities;
    private String author;
    private LocalDateTime updatedAt;

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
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

    public String getAuthor() {
        return author;
    }

    public void setAuthor(String author) {
        this.author = author;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
