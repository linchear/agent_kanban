package com.agentkanban.service;

import com.agentkanban.dto.CardDTO;
import com.agentkanban.model.Comment;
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

class AgentServiceTest {

    @Mock
    private CardService cardService;

    @InjectMocks
    private AgentService agentService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testGetAgentOperations() {
        // When
        String operations = agentService.getAgentOperations();

        // Then
        assertNotNull(operations);
        assertTrue(operations.contains("createCard"));
        assertTrue(operations.contains("updateCardStatus"));
        assertTrue(operations.contains("addComment"));
    }

    @Test
    void testCreateCard() {
        // Given
        CardDTO cardDTO = new CardDTO();
        cardDTO.setOwner("owner");
        cardDTO.setDescription("description");
        cardDTO.setStatus("backlog");
        
        when(cardService.createCard(any(CardDTO.class))).thenReturn(cardDTO);

        // When
        CardDTO result = agentService.createCard("owner", "description", 1L);

        // Then
        assertNotNull(result);
        assertEquals("owner", result.getOwner());
        assertEquals("description", result.getDescription());
        assertEquals("backlog", result.getStatus());
        verify(cardService, times(1)).createCard(any(CardDTO.class));
    }

    @Test
    void testUpdateCardStatus_ValidStatus() {
        // Given
        CardDTO cardDTO = new CardDTO();
        cardDTO.setId(1L);
        cardDTO.setStatus("todo");
        
        when(cardService.updateCard(anyLong(), any(CardDTO.class))).thenReturn(cardDTO);

        // When
        CardDTO result = agentService.updateCardStatus(1L, "todo");

        // Then
        assertNotNull(result);
        assertEquals("todo", result.getStatus());
        verify(cardService, times(1)).updateCard(eq(1L), any(CardDTO.class));
    }

    @Test
    void testUpdateCardStatus_NeedsFeedbackIsValid() {
        CardDTO cardDTO = new CardDTO();
        cardDTO.setStatus("needs-feedback");
        when(cardService.updateCard(eq(1L), any(CardDTO.class))).thenReturn(cardDTO);

        assertEquals("needs-feedback", agentService.updateCardStatus(1L, "needs-feedback").getStatus());
    }

    @Test
    void testUpdateCardStatus_InvalidStatus() {
        // When & Then
        assertThrows(IllegalArgumentException.class, () -> {
            agentService.updateCardStatus(1L, "invalid_status");
        });
    }

    @Test
    void testAddComment() {
        // Given
        Comment comment = new Comment("author", "content");
        comment.setId(1L);
        when(cardService.addCommentToCard(anyLong(), any(Comment.class))).thenReturn(comment);

        // When
        Comment result = agentService.addComment(1L, "author", "content");

        // Then
        assertNotNull(result);
        assertEquals("author", result.getAuthor());
        assertEquals("content", result.getContent());
        verify(cardService, times(1)).addCommentToCard(eq(1L), any(Comment.class));
    }

    @Test
    void testGetCardsByStatus() {
        // Given
        CardDTO cardDTO = new CardDTO();
        cardDTO.setStatus("todo");
        when(cardService.getCardsByStatus(anyString())).thenReturn(Arrays.asList(cardDTO));

        // When
        List<CardDTO> result = agentService.getCardsByStatus("todo");

        // Then
        assertEquals(1, result.size());
        assertEquals("todo", result.get(0).getStatus());
        verify(cardService, times(1)).getCardsByStatus("todo");
    }

    @Test
    void testGetCardsByOwner() {
        // Given
        CardDTO cardDTO = new CardDTO();
        cardDTO.setOwner("owner");
        when(cardService.getCardsByOwner(anyString())).thenReturn(Arrays.asList(cardDTO));

        // When
        List<CardDTO> result = agentService.getCardsByOwner("owner");

        // Then
        assertEquals(1, result.size());
        assertEquals("owner", result.get(0).getOwner());
        verify(cardService, times(1)).getCardsByOwner("owner");
    }

    @Test
    void testGetChildCards() {
        // Given
        CardDTO cardDTO = new CardDTO();
        cardDTO.setId(1L);
        when(cardService.getChildCards(anyLong())).thenReturn(Arrays.asList(cardDTO));

        // When
        List<CardDTO> result = agentService.getChildCards(1L);

        // Then
        assertEquals(1, result.size());
        verify(cardService, times(1)).getChildCards(1L);
    }

    @Test
    void testGetCardDetails() {
        // Given
        CardDTO cardDTO = new CardDTO();
        cardDTO.setId(1L);
        cardDTO.setOwner("owner");
        when(cardService.getCardById(anyLong())).thenReturn(Optional.of(cardDTO));

        // When
        CardDTO result = agentService.getCardDetails(1L);

        // Then
        assertNotNull(result);
        assertEquals(1L, result.getId());
        assertEquals("owner", result.getOwner());
        verify(cardService, times(1)).getCardById(1L);
    }
}