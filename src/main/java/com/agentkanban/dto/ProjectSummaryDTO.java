package com.agentkanban.dto;

import java.time.LocalDateTime;

/**
 * A project's briefing for the human reader: a summary of the outstanding work and the suggested
 * priorities, both markdown written by an agent. Also the request body for updating them.
 */
public class ProjectSummaryDTO {
    private Long projectId;
    private String projectName;
    private String summary;
    private String priorities;
    private String author;
    private LocalDateTime updatedAt;

    public Long getProjectId() {
        return projectId;
    }

    public void setProjectId(Long projectId) {
        this.projectId = projectId;
    }

    public String getProjectName() {
        return projectName;
    }

    public void setProjectName(String projectName) {
        this.projectName = projectName;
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
