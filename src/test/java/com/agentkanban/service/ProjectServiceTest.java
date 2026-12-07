package com.agentkanban.service;

import com.agentkanban.dto.ProjectSummaryDTO;
import com.agentkanban.model.BoardSummary;
import com.agentkanban.model.Card;
import com.agentkanban.model.Project;
import com.agentkanban.repository.BoardSummaryRepository;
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

    @Mock
    private BoardSummaryRepository boardSummaryRepository;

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

    @Test
    void testUpdateSummary_ChangesOnlyTheFieldsSent() {
        Project project = new Project("proj", "desc");
        project.setId(1L);
        project.setPriorities("1. old");
        when(projectRepository.findById(1L)).thenReturn(Optional.of(project));
        when(projectRepository.save(project)).thenReturn(project);

        ProjectSummaryDTO update = new ProjectSummaryDTO();
        update.setSummary("  Three cards open  ");
        update.setAuthor("claude");
        ProjectSummaryDTO result = projectService.updateSummary(1L, update);

        assertEquals("Three cards open", result.getSummary());
        assertEquals("1. old", result.getPriorities(), "priorities were not sent, so they stay");
        assertEquals("claude", result.getAuthor());
        assertNotNull(result.getUpdatedAt());
        assertEquals("proj", result.getProjectName());

        ProjectSummaryDTO clear = new ProjectSummaryDTO();
        clear.setPriorities(" ");
        assertNull(projectService.updateSummary(1L, clear).getPriorities(), "a blank value clears the field");
    }

    @Test
    void testUpdateSummary_RejectsEmptyAndTooLong() {
        Project project = new Project("proj", "desc");
        project.setId(1L);
        when(projectRepository.findById(1L)).thenReturn(Optional.of(project));

        assertThrows(IllegalArgumentException.class, () -> projectService.updateSummary(1L, new ProjectSummaryDTO()));
        ProjectSummaryDTO tooLong = new ProjectSummaryDTO();
        tooLong.setSummary("x".repeat(ProjectService.SUMMARY_MAX + 1));
        assertThrows(IllegalArgumentException.class, () -> projectService.updateSummary(1L, tooLong));
        verify(projectRepository, never()).save(any());
    }

    @Test
    void testSummary_UnknownProject() {
        when(projectRepository.findById(9L)).thenReturn(Optional.empty());
        assertThrows(java.util.NoSuchElementException.class, () -> projectService.getSummary(9L));
    }

    @Test
    void testBoardSummary_EmptyUntilWrittenThenPartialUpdates() {
        when(boardSummaryRepository.findById(BoardSummary.ID)).thenReturn(Optional.empty());
        ProjectSummaryDTO empty = projectService.getBoardSummary();
        assertNull(empty.getProjectId());
        assertNull(empty.getSummary());
        assertNull(empty.getUpdatedAt());

        when(boardSummaryRepository.save(any(BoardSummary.class))).thenAnswer(call -> call.getArgument(0));
        ProjectSummaryDTO update = new ProjectSummaryDTO();
        update.setPriorities("1. hockey first");
        update.setAuthor("claude");
        ProjectSummaryDTO result = projectService.updateBoardSummary(update);

        assertEquals("1. hockey first", result.getPriorities());
        assertNull(result.getSummary());
        assertEquals("claude", result.getAuthor());
        assertNotNull(result.getUpdatedAt());
        assertThrows(IllegalArgumentException.class, () -> projectService.updateBoardSummary(new ProjectSummaryDTO()));
    }
}
