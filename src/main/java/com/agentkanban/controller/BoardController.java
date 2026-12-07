package com.agentkanban.controller;

import com.agentkanban.dto.ProjectSummaryDTO;
import com.agentkanban.service.ProjectService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.web.bind.annotation.*;

/**
 * The briefing for the whole board: one summary and one list of suggested priorities across all
 * projects, written by agents and shown to humans when "All projects" is selected.
 */
@RestController
@RequestMapping("/api/summary")
@CrossOrigin(origins = "*")
public class BoardController {

    @Autowired
    private ProjectService projectService;

    // Same shape as a project's summary, with projectId and projectName null
    @GetMapping
    public ProjectSummaryDTO getBoardSummary() {
        return projectService.getBoardSummary();
    }

    // Set the summary and/or suggested priorities; only the fields sent change
    @PutMapping
    public ProjectSummaryDTO updateBoardSummary(@RequestBody ProjectSummaryDTO update) {
        return projectService.updateBoardSummary(update);
    }
}
