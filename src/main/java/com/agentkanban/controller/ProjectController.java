package com.agentkanban.controller;

import com.agentkanban.dto.CategoryDTO;
import com.agentkanban.dto.ProjectDTO;
import com.agentkanban.dto.ProjectSummaryDTO;
import com.agentkanban.service.CardService;
import com.agentkanban.service.ProjectService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;

@RestController
@RequestMapping("/api/projects")
@CrossOrigin(origins = "*")
public class ProjectController {
    
    @Autowired
    private ProjectService projectService;
    
    @Autowired
    private CardService cardService;
    
    // Get all projects
    @GetMapping
    public List<ProjectDTO> getAllProjects() {
        return projectService.getAllProjects();
    }
    
    // Get project by ID
    @GetMapping("/{id}")
    public ResponseEntity<ProjectDTO> getProjectById(@PathVariable Long id) {
        Optional<ProjectDTO> project = projectService.getProjectById(id);
        return project.map(ResponseEntity::ok).orElse(ResponseEntity.notFound().build());
    }
    
    // Get a project's categories, each with the cards in that category
    @GetMapping("/{id}/categories")
    public ResponseEntity<List<CategoryDTO>> getProjectCategories(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(cardService.getCategoriesForProject(id));
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Get the project's summary and suggested priorities (written by agents, read by humans)
    @GetMapping({"/{id}/summary", "/{id}/priorities"})
    public ResponseEntity<ProjectSummaryDTO> getProjectSummary(@PathVariable Long id) {
        try {
            return ResponseEntity.ok(projectService.getSummary(id));
        } catch (NoSuchElementException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Set the summary and/or suggested priorities; only the fields sent change
    @PutMapping("/{id}/summary")
    public ResponseEntity<ProjectSummaryDTO> updateProjectSummary(@PathVariable Long id,
                                                                  @RequestBody ProjectSummaryDTO update) {
        try {
            return ResponseEntity.ok(projectService.updateSummary(id, update));
        } catch (NoSuchElementException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Set only the suggested priorities; the body is the markdown text itself
    @PutMapping(value = "/{id}/priorities", consumes = "text/plain")
    public ResponseEntity<ProjectSummaryDTO> updateProjectPriorities(@PathVariable Long id,
                                                                     @RequestBody String priorities,
                                                                     @RequestParam(required = false) String author) {
        ProjectSummaryDTO update = new ProjectSummaryDTO();
        update.setPriorities(priorities);
        update.setAuthor(author);
        return updateProjectSummary(id, update);
    }
    
    // Create new project
    @PostMapping
    public ResponseEntity<ProjectDTO> createProject(@RequestBody ProjectDTO project) {
        ProjectDTO createdProject = projectService.createProject(project);
        return ResponseEntity.status(HttpStatus.CREATED).body(createdProject);
    }
    
    // Update project
    @PutMapping("/{id}")
    public ResponseEntity<ProjectDTO> updateProject(@PathVariable Long id, @RequestBody ProjectDTO projectDetails) {
        try {
            ProjectDTO updatedProject = projectService.updateProject(id, projectDetails);
            return ResponseEntity.ok(updatedProject);
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
    
    // Delete project
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteProject(@PathVariable Long id) {
        try {
            projectService.deleteProject(id);
            return ResponseEntity.noContent().build();
        } catch (RuntimeException e) {
            return ResponseEntity.notFound().build();
        }
    }
}