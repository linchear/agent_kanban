package com.agentkanban.service;

import com.agentkanban.dto.CardDTO;
import com.agentkanban.dto.CategoryDTO;
import com.agentkanban.model.Card;
import com.agentkanban.model.Comment;
import com.agentkanban.model.Project;
import com.agentkanban.repository.CardRepository;
import com.agentkanban.repository.CommentRepository;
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

class CardServiceTest {

    @Mock
    private CardRepository cardRepository;

    @Mock
    private CommentRepository commentRepository;

    @Mock
    private ProjectRepository projectRepository;

    @InjectMocks
    private CardService cardService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void testGetAllCards() {
        // Given
        Card card1 = new Card("owner1", "description1");
        Card card2 = new Card("owner2", "description2");
        when(cardRepository.findAll()).thenReturn(Arrays.asList(card1, card2));

        // When
        List<CardDTO> result = cardService.getAllCards();

        // Then
        assertEquals(2, result.size());
        verify(cardRepository, times(1)).findAll();
    }

    @Test
    void testGetCardById_Exists() {
        // Given
        Card card = new Card("owner", "description");
        card.setId(1L);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(card));

        // When
        Optional<CardDTO> result = cardService.getCardById(1L);

        // Then
        assertTrue(result.isPresent());
        assertEquals("owner", result.get().getOwner());
        verify(cardRepository, times(1)).findById(1L);
    }

    @Test
    void testGetCardById_NotExists() {
        // Given
        when(cardRepository.findById(1L)).thenReturn(Optional.empty());

        // When
        Optional<CardDTO> result = cardService.getCardById(1L);

        // Then
        assertFalse(result.isPresent());
        verify(cardRepository, times(1)).findById(1L);
    }

    @Test
    void testCreateCard() {
        // Given
        CardDTO card = new CardDTO();
        card.setOwner("owner");
        card.setDescription("description");
        card.setStatus("backlog");
        card.setProjectId(5L);
        Project project = new Project("proj", "desc");
        project.setId(5L);
        when(projectRepository.findById(5L)).thenReturn(Optional.of(project));
        when(cardRepository.save(any(Card.class))).thenAnswer(invocation -> {
            Card saved = invocation.getArgument(0);
            saved.setId(1L);
            return saved;
        });

        // When
        CardDTO result = cardService.createCard(card);

        // Then
        assertNotNull(result.getId());
        assertEquals("owner", result.getOwner());
        assertEquals("description", result.getDescription());
        assertEquals(5L, result.getProjectId());
        verify(cardRepository, times(1)).save(any(Card.class));
    }

    @Test
    void testCreateCard_WithoutProjectRejected() {
        CardDTO card = new CardDTO();
        card.setOwner("owner");
        card.setDescription("description");

        assertThrows(IllegalArgumentException.class, () -> cardService.createCard(card));
        verify(cardRepository, never()).save(any(Card.class));
    }

    @Test
    void testCreateCard_UnknownProjectRejected() {
        CardDTO card = new CardDTO();
        card.setProjectId(99L);
        when(projectRepository.findById(99L)).thenReturn(Optional.empty());

        assertThrows(IllegalArgumentException.class, () -> cardService.createCard(card));
        verify(cardRepository, never()).save(any(Card.class));
    }

    @Test
    void testUpdateCard_CannotLeaveCardWithoutProject() {
        Card existing = new Card("owner", "description");
        existing.setId(1L);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(existing));

        CardDTO details = new CardDTO();
        details.setDescription("new");

        assertThrows(IllegalArgumentException.class, () -> cardService.updateCard(1L, details));
        verify(cardRepository, never()).save(any(Card.class));
    }

    @Test
    void testDeleteCard_DetachesChildren() {
        Card parent = new Card("owner", "parent");
        parent.setId(1L);
        Card child = new Card("owner", "child");
        child.setParent(parent);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(cardRepository.findByParent(parent)).thenReturn(Arrays.asList(child));

        cardService.deleteCard(1L);

        assertNull(child.getParent());
        verify(cardRepository).delete(parent);
    }

    @Test
    void testUpdateCard_StatusChange() {
        // Given
        Card existingCard = new Card("owner", "description");
        existingCard.setId(1L);
        existingCard.setStatus("backlog");
        Project project = new Project("proj", "desc");
        project.setId(5L);
        existingCard.setProject(project);
        when(projectRepository.findById(5L)).thenReturn(Optional.of(project));
        when(cardRepository.findById(1L)).thenReturn(Optional.of(existingCard));
        when(cardRepository.save(any(Card.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CardDTO updateDetails = new CardDTO();
        updateDetails.setOwner("owner");
        updateDetails.setDescription("description");
        updateDetails.setStatus("todo");

        // When
        CardDTO result = cardService.updateCard(1L, updateDetails);

        // Then
        assertEquals("todo", result.getStatus());
        verify(cardRepository, times(1)).findById(1L);
        verify(cardRepository, times(1)).save(existingCard);
    }

    @Test
    void testAddCommentToCard() {
        // Given
        Card card = new Card("owner", "description");
        card.setId(1L);
        Comment comment = new Comment("author", "content");

        when(cardRepository.findById(1L)).thenReturn(Optional.of(card));
        when(commentRepository.save(any(Comment.class))).thenAnswer(invocation -> {
            Comment saved = invocation.getArgument(0);
            saved.setId(1L);
            return saved;
        });

        // When
        Comment result = cardService.addCommentToCard(1L, comment);

        // Then
        assertNotNull(result.getId());
        assertEquals("author", result.getAuthor());
        assertEquals("content", result.getContent());
        verify(cardRepository, times(1)).findById(1L);
        verify(commentRepository, times(1)).save(comment);
    }

    @Test
    void testCreateCard_TrimsCategory() {
        CardDTO card = new CardDTO();
        card.setProjectId(5L);
        card.setCategory("  backend ");
        Project project = new Project("proj", "desc");
        project.setId(5L);
        when(projectRepository.findById(5L)).thenReturn(Optional.of(project));
        when(cardRepository.save(any(Card.class))).thenAnswer(invocation -> invocation.getArgument(0));

        assertEquals("backend", cardService.createCard(card).getCategory());
    }

    @Test
    void testUpdateCard_BlankCategoryClears() {
        Project project = new Project("proj", "desc");
        project.setId(5L);
        Card existing = new Card("owner", "description");
        existing.setProject(project);
        existing.setCategory("backend");
        when(cardRepository.findById(1L)).thenReturn(Optional.of(existing));
        when(projectRepository.findById(5L)).thenReturn(Optional.of(project));
        when(cardRepository.save(any(Card.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CardDTO unchanged = new CardDTO();
        assertEquals("backend", cardService.updateCard(1L, unchanged).getCategory());

        CardDTO clear = new CardDTO();
        clear.setCategory("  ");
        assertNull(cardService.updateCard(1L, clear).getCategory());
    }

    @Test
    void testGetCategoriesForProject_GroupsCards() {
        Project project = new Project("proj", "desc");
        project.setId(5L);
        Card a = new Card("o", "a");
        a.setCategory("frontend");
        Card b = new Card("o", "b");
        b.setCategory("backend");
        Card c = new Card("o", "c");
        c.setCategory("backend");
        Card d = new Card("o", "d");
        when(projectRepository.findById(5L)).thenReturn(Optional.of(project));
        when(cardRepository.findByProject(project)).thenReturn(Arrays.asList(a, b, c, d));

        List<CategoryDTO> result = cardService.getCategoriesForProject(5L);

        assertEquals(3, result.size());
        assertEquals("backend", result.get(0).getCategory());
        assertEquals(2, result.get(0).getCardCount());
        assertEquals("frontend", result.get(1).getCategory());
        assertNull(result.get(2).getCategory());
        assertEquals(1, result.get(2).getCards().size());
    }

    @Test
    void testGetCategoriesForProject_UnknownProject() {
        when(projectRepository.findById(9L)).thenReturn(Optional.empty());
        assertThrows(RuntimeException.class, () -> cardService.getCategoriesForProject(9L));
    }

    @Test
    void testTitle_TrimmedOnCreateAndUpdatedPartially() {
        Project project = new Project("proj", "desc");
        project.setId(5L);
        when(projectRepository.findById(5L)).thenReturn(Optional.of(project));
        when(cardRepository.save(any(Card.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CardDTO card = new CardDTO();
        card.setProjectId(5L);
        card.setTitle("  My title ");
        assertEquals("My title", cardService.createCard(card).getTitle());

        Card existing = new Card("owner", "description");
        existing.setProject(project);
        existing.setTitle("Old");
        when(cardRepository.findById(1L)).thenReturn(Optional.of(existing));

        assertEquals("Old", cardService.updateCard(1L, new CardDTO()).getTitle());
        CardDTO rename = new CardDTO();
        rename.setTitle("New");
        assertEquals("New", cardService.updateCard(1L, rename).getTitle());
    }

    private Project project(long id) {
        Project project = new Project("proj" + id, "desc");
        project.setId(id);
        return project;
    }

    private Card card(long id, Project project, Card parent) {
        Card card = new Card("owner", "card " + id);
        card.setId(id);
        card.setProject(project);
        card.setParent(parent);
        return card;
    }

    @Test
    void testCreateChild_DefaultsToParentsProject() {
        Project p = project(5L);
        Card parent = card(1L, p, null);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(projectRepository.findById(5L)).thenReturn(Optional.of(p));
        when(cardRepository.save(any(Card.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CardDTO dto = new CardDTO();
        dto.setParentId(1L);

        CardDTO result = cardService.createCard(dto);
        assertEquals(1L, result.getParentId());
        assertEquals(5L, result.getProjectId());
    }

    @Test
    void testCreateChild_OfAChildRejected() {
        Project p = project(5L);
        Card parent = card(1L, p, null);
        Card child = card(2L, p, parent);
        when(cardRepository.findById(2L)).thenReturn(Optional.of(child));
        when(projectRepository.findById(5L)).thenReturn(Optional.of(p));

        CardDTO dto = new CardDTO();
        dto.setProjectId(5L);
        dto.setParentId(2L);

        assertThrows(IllegalArgumentException.class, () -> cardService.createCard(dto));
        verify(cardRepository, never()).save(any(Card.class));
    }

    @Test
    void testCreateChild_ParentInOtherProjectRejected() {
        Card parent = card(1L, project(5L), null);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(projectRepository.findById(6L)).thenReturn(Optional.of(project(6L)));

        CardDTO dto = new CardDTO();
        dto.setProjectId(6L);
        dto.setParentId(1L);

        assertThrows(IllegalArgumentException.class, () -> cardService.createCard(dto));
    }

    @Test
    void testUpdateCard_CardWithChildrenCannotBecomeChild() {
        Project p = project(5L);
        Card parent = card(1L, p, null);
        Card other = card(3L, p, null);
        Card child = card(2L, p, parent);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(cardRepository.findById(3L)).thenReturn(Optional.of(other));
        when(projectRepository.findById(5L)).thenReturn(Optional.of(p));
        when(cardRepository.findByParent(parent)).thenReturn(Arrays.asList(child));

        CardDTO dto = new CardDTO();
        dto.setParentId(3L);

        assertThrows(IllegalArgumentException.class, () -> cardService.updateCard(1L, dto));
        assertNull(parent.getParent());
    }

    @Test
    void testUpdateCard_CannotBeOwnParent() {
        Project p = project(5L);
        Card card = card(1L, p, null);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(card));
        when(projectRepository.findById(5L)).thenReturn(Optional.of(p));

        CardDTO dto = new CardDTO();
        dto.setParentId(1L);

        assertThrows(IllegalArgumentException.class, () -> cardService.updateCard(1L, dto));
    }

    @Test
    void testUpdateCard_MakeChildThenClearParent() {
        Project p = project(5L);
        Card parent = card(1L, p, null);
        Card card = card(2L, p, null);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(cardRepository.findById(2L)).thenReturn(Optional.of(card));
        when(projectRepository.findById(5L)).thenReturn(Optional.of(p));
        when(cardRepository.save(any(Card.class))).thenAnswer(invocation -> invocation.getArgument(0));

        CardDTO setParent = new CardDTO();
        setParent.setParentId(1L);
        assertEquals(1L, cardService.updateCard(2L, setParent).getParentId());

        CardDTO clear = new CardDTO();
        clear.setParentId(0L);
        assertNull(cardService.updateCard(2L, clear).getParentId());
    }

    @Test
    void testUpdateCard_ChildCannotChangeProjectAlone() {
        Project p = project(5L);
        Card parent = card(1L, p, null);
        Card child = card(2L, p, parent);
        when(cardRepository.findById(2L)).thenReturn(Optional.of(child));
        when(projectRepository.findById(6L)).thenReturn(Optional.of(project(6L)));

        CardDTO dto = new CardDTO();
        dto.setProjectId(6L);

        assertThrows(IllegalArgumentException.class, () -> cardService.updateCard(2L, dto));
    }

    @Test
    void testUpdateCard_ParentWithChildrenCannotChangeProject() {
        Project p = project(5L);
        Card parent = card(1L, p, null);
        Card child = card(2L, p, parent);
        when(cardRepository.findById(1L)).thenReturn(Optional.of(parent));
        when(projectRepository.findById(6L)).thenReturn(Optional.of(project(6L)));
        when(cardRepository.findByParent(parent)).thenReturn(Arrays.asList(child));

        CardDTO dto = new CardDTO();
        dto.setProjectId(6L);

        assertThrows(IllegalArgumentException.class, () -> cardService.updateCard(1L, dto));
    }

    @Test
    void testGetCommentForCard_OnlyReturnsCommentsOfThatCard() {
        Card card = new Card("owner", "description");
        card.setId(1L);
        Comment comment = new Comment("author", "content");
        comment.setId(7L);
        comment.setCard(card);
        when(commentRepository.findById(7L)).thenReturn(Optional.of(comment));

        assertSame(comment, cardService.getCommentForCard(1L, 7L));
        assertThrows(RuntimeException.class, () -> cardService.getCommentForCard(2L, 7L));
        assertThrows(RuntimeException.class, () -> cardService.getCommentForCard(1L, 8L));
    }

    @Test
    void testSearchCards_FiltersCombineAndTreatMissingStatusAsBacklog() {
        Project p1 = project(1L);
        Project p2 = project(2L);
        Card a = card(1L, p1, null);
        a.setStatus("todo");
        a.setCategory("Docs");
        Card b = card(2L, p1, null);
        b.setOwner("someone");
        Card c = card(3L, p2, null);
        c.setStatus("todo");
        when(cardRepository.findAll()).thenReturn(Arrays.asList(a, b, c));

        assertEquals(3, cardService.searchCards(null, null, null, null).size());
        assertEquals(2, cardService.searchCards(1L, null, null, null).size());
        assertEquals(2, cardService.searchCards(null, "todo", null, null).size());
        assertEquals(1, cardService.searchCards(null, "backlog", null, null).size(), "no status counts as backlog");
        assertEquals(1, cardService.searchCards(1L, "todo", "OWNER", "docs").size(), "owner and category ignore case");
        assertEquals(0, cardService.searchCards(2L, "backlog", null, null).size());
    }
}
