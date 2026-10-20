package com.agentkanban.service;

import com.agentkanban.model.Card;
import com.agentkanban.model.Project;
import com.agentkanban.repository.CardRepository;
import com.agentkanban.repository.ProjectRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.util.Arrays;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.Mockito.*;

class ProjectServiceTest {

    @Mock
    private ProjectRepository projectRepository;

    @Mock
    private CardRepository cardRepository;

    @InjectMocks
    private ProjectService projectService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testDeleteProject_DeletesItsCards() {
        Project project = new Project("proj", "desc");
        project.setId(1L);
        Card parent = new Card("owner", "parent");
        Card child = new Card("owner", "child");
        child.setParent(parent);
        List<Card> cards = Arrays.asList(parent, child);
        when(projectRepository.findById(1L)).thenReturn(Optional.of(project));
        when(cardRepository.findByProject(project)).thenReturn(cards);

        projectService.deleteProject(1L);

        assertNull(child.getParent());
        verify(cardRepository).deleteAll(cards);
        verify(projectRepository).delete(project);
    }

    @Test
    void testDeleteProject_NotFound() {
        when(projectRepository.findById(1L)).thenReturn(Optional.empty());

        assertThrows(RuntimeException.class, () -> projectService.deleteProject(1L));
        verify(cardRepository, never()).deleteAll(any());
    }
}
