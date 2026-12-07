package com.agentkanban.service;

import com.agentkanban.dto.ProjectDTO;
import com.agentkanban.dto.ProjectSummaryDTO;
import com.agentkanban.model.BoardSummary;
import com.agentkanban.model.Card;
import com.agentkanban.model.Project;
import com.agentkanban.repository.BoardSummaryRepository;
import com.agentkanban.repository.CardRepository;
import com.agentkanban.repository.ProjectRepository;
import com.agentkanban.util.DTOMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class ProjectService {
    
    public static final int SUMMARY_MAX = 10000;
    
    @Autowired
    private ProjectRepository projectRepository;
    
    @Autowired
    private CardRepository cardRepository;
    
    @Autowired
    private BoardSummaryRepository boardSummaryRepository;
    
    public List<ProjectDTO> getAllProjects() {
        return projectRepository.findAll().stream()
                .map(DTOMapper::toProjectDTO)
                .collect(Collectors.toList());
    }
    
    public Optional<ProjectDTO> getProjectById(Long id) {
        return projectRepository.findById(id).map(DTOMapper::toProjectDTO);
    }
    
    public ProjectDTO createProject(ProjectDTO projectDTO) {
        // Convert DTO to entity
        Project project = DTOMapper.toProject(projectDTO);
        
        // Check if project with same name already exists
        List<Project> existingProjects = projectRepository.findByName(project.getName());
        if (!existingProjects.isEmpty()) {
            throw new RuntimeException("A project with name '" + project.getName() + "' already exists");
        }
        
        project.setCreatedAt(LocalDateTime.now());
        project.setUpdatedAt(LocalDateTime.now());
        Project savedProject = projectRepository.save(project);
        return DTOMapper.toProjectDTO(savedProject);
    }
    
    public ProjectDTO updateProject(Long id, ProjectDTO projectDetails) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Project not found with id: " + id));
        
        // Check if another project with same name exists (excluding current project)
        List<Project> existingProjects = projectRepository.findByName(projectDetails.getName());
        if (!existingProjects.isEmpty() && !existingProjects.get(0).getId().equals(id)) {
            throw new RuntimeException("A project with name '" + projectDetails.getName() + "' already exists");
        }
        
        project.setName(projectDetails.getName());
        project.setDescription(projectDetails.getDescription());
        project.setUpdatedAt(LocalDateTime.now());
        
        Project updatedProject = projectRepository.save(project);
        return DTOMapper.toProjectDTO(updatedProject);
    }
    
    /** The project's briefing for humans: summary and suggested priorities (both may be empty). */
    public ProjectSummaryDTO getSummary(Long id) {
        return DTOMapper.toProjectSummaryDTO(findProject(id));
    }
    
    /**
     * Sets the project's summary and/or suggested priorities (markdown). Only the fields that are
     * sent (non-null) change; a blank value clears that field.
     */
    public ProjectSummaryDTO updateSummary(Long id, ProjectSummaryDTO update) {
        Project project = findProject(id);
        if (update == null || (update.getSummary() == null && update.getPriorities() == null)) {
            throw new IllegalArgumentException("Send \"summary\" and/or \"priorities\" (markdown text)");
        }
        if (update.getSummary() != null) {
            project.setSummary(briefingText("summary", update.getSummary()));
        }
        if (update.getPriorities() != null) {
            project.setPriorities(briefingText("priorities", update.getPriorities()));
        }
        project.setSummaryAuthor(DTOMapper.normalizeText(update.getAuthor()));
        project.setSummaryUpdatedAt(LocalDateTime.now());
        return DTOMapper.toProjectSummaryDTO(projectRepository.save(project));
    }
    
    /** The briefing for the whole board (all projects together); empty until an agent writes it. */
    public ProjectSummaryDTO getBoardSummary() {
        return toBoardSummaryDTO(boardSummaryRepository.findById(BoardSummary.ID).orElseGet(BoardSummary::new));
    }
    
    /** As {@link #updateSummary}, for the single board-wide briefing. */
    public ProjectSummaryDTO updateBoardSummary(ProjectSummaryDTO update) {
        if (update == null || (update.getSummary() == null && update.getPriorities() == null)) {
            throw new IllegalArgumentException("Send \"summary\" and/or \"priorities\" (markdown text)");
        }
        BoardSummary board = boardSummaryRepository.findById(BoardSummary.ID).orElseGet(BoardSummary::new);
        if (update.getSummary() != null) {
            board.setSummary(briefingText("summary", update.getSummary()));
        }
        if (update.getPriorities() != null) {
            board.setPriorities(briefingText("priorities", update.getPriorities()));
        }
        board.setAuthor(DTOMapper.normalizeText(update.getAuthor()));
        board.setUpdatedAt(LocalDateTime.now());
        return toBoardSummaryDTO(boardSummaryRepository.save(board));
    }
    
    private static ProjectSummaryDTO toBoardSummaryDTO(BoardSummary board) {
        ProjectSummaryDTO dto = new ProjectSummaryDTO(); // projectId and projectName stay null: all projects
        dto.setSummary(board.getSummary());
        dto.setPriorities(board.getPriorities());
        dto.setAuthor(board.getAuthor());
        dto.setUpdatedAt(board.getUpdatedAt());
        return dto;
    }
    
    private Project findProject(Long id) {
        return projectRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Project not found with id: " + id));
    }
    
    private static String briefingText(String field, String value) {
        String text = value.trim();
        if (text.length() > SUMMARY_MAX) {
            throw new IllegalArgumentException(
                    field + " is too long (" + text.length() + " characters; the limit is " + SUMMARY_MAX + ")");
        }
        return text.isEmpty() ? null : text;
    }
    
    @Transactional
    public void deleteProject(Long id) {
        Project project = projectRepository.findById(id)
                .orElseThrow(() -> new RuntimeException("Project not found with id: " + id));
        // Deleting a project deletes all of its cards. Clear parent links first so
        // the delete order of parent/child cards cannot violate the foreign key.
        List<Card> cards = cardRepository.findByProject(project);
        for (Card card : cards) {
            card.setParent(null);
        }
        cardRepository.saveAll(cards);
        cardRepository.deleteAll(cards);
        projectRepository.delete(project);
    }
}