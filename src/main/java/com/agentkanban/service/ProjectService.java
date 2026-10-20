package com.agentkanban.service;

import com.agentkanban.dto.ProjectDTO;
import com.agentkanban.model.Card;
import com.agentkanban.model.Project;
import com.agentkanban.repository.CardRepository;
import com.agentkanban.repository.ProjectRepository;
import com.agentkanban.util.DTOMapper;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@Service
public class ProjectService {
    
    @Autowired
    private ProjectRepository projectRepository;
    
    @Autowired
    private CardRepository cardRepository;
    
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