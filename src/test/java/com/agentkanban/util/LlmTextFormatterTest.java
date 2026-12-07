package com.agentkanban.util;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.Test;

import static org.junit.jupiter.api.Assertions.*;

class LlmTextFormatterTest {

    private final ObjectMapper mapper = new ObjectMapper();

    private String format(String json, int status) throws Exception {
        JsonNode node = mapper.readTree(json);
        return LlmTextFormatter.format(node, status, "/api/test");
    }

    private static final String CARD = "{\"id\":15,\"owner\":\"claude\",\"title\":\"Fix tests\",\"description\":\"Fix unit tests for the DTO service\","
            + "\"status\":\"done\",\"category\":\"testing\",\"parentId\":null,\"projectId\":1,"
            + "\"comments\":[{\"id\":83,\"author\":\"alice\",\"content\":\"looks good\\nthanks\",\"createdAt\":\"2026-10-19T21:19:52.157892\",\"cardId\":15}],"
            + "\"history\":[{\"id\":1,\"action\":\"status_changed\",\"oldValue\":\"todo\",\"newValue\":\"done\",\"timestamp\":\"2026-10-19T21:20:00\",\"cardId\":15}],"
            + "\"createdAt\":\"2026-10-19T13:28:30.212769\",\"updatedAt\":\"2026-10-19T21:20:00\"}";

    @Test
    void testCardDetail() throws Exception {
        String text = format(CARD, 200);
        assertTrue(text.startsWith("Card #15: Fix tests\nStatus: done\nProject: 1\nCategory: testing\nOwner: claude\n"), text);
        assertTrue(text.contains("Created: 2026-10-19 13:28 | Updated: 2026-10-19 21:20"));
        assertTrue(text.contains("Description:\nFix unit tests for the DTO service"));
        assertTrue(text.contains("Comments (1):\n- #83 alice 2026-10-19 21:19: looks good\n  thanks"));
        assertTrue(text.contains("History:\n- 2026-10-19 21:20 status_changed todo -> done"));
        assertTrue(format(CARD.replace("\"oldValue\":\"todo\"", "\"oldValue\":null"), 200).contains("status_changed -> done"), "no dangling dash when there is no old value");
        assertFalse(text.contains("Parent:"), "no parent line for top-level cards");
        assertFalse(text.contains("{"), "no JSON in the output");
    }

    @Test
    void testCardListIsOneLinePerCard() throws Exception {
        String text = format("[" + CARD + "," + CARD.replace("\"id\":15", "\"id\":16").replace("\"parentId\":null", "\"parentId\":15") + "]", 200);
        String[] lines = text.split("\n");
        assertEquals("2 cards:", lines[0]);
        assertEquals("#15 [done] Fix tests | project 1 | category testing | owner claude", lines[1]);
        assertEquals("    Fix unit tests for the DTO service", lines[2]);
        assertEquals("#16 [done] Fix tests | project 1 | category testing | owner claude | parent #15", lines[3]);
    }

    @Test
    void testLongDescriptionsAreTruncatedInLists() throws Exception {
        String longText = "word ".repeat(100).trim();
        String text = format("[{\"id\":1,\"owner\":\"o\",\"title\":\"T\",\"description\":\"" + longText + "\",\"status\":null,\"projectId\":2}]", 200);
        String descLine = text.split("\n")[2];
        assertTrue(descLine.endsWith("..."));
        assertTrue(descLine.length() < 175);
        assertTrue(text.contains("[backlog]"), "a missing status is shown as backlog");
    }

    @Test
    void testCardWithoutTitleFallsBackToDescription() throws Exception {
        String text = format("[{\"id\":1,\"owner\":\"o\",\"title\":null,\"description\":\"Only a description\",\"status\":\"todo\",\"projectId\":2}]", 200);
        assertEquals("1 card:\n#1 [todo] Only a description | project 2 | owner o", text);
    }

    @Test
    void testCategoriesAreGrouped() throws Exception {
        String card = "{\"id\":1,\"owner\":\"o\",\"title\":\"A\",\"description\":\"d\",\"status\":\"todo\",\"projectId\":2}";
        String text = format("[{\"category\":\"backend\",\"cardCount\":1,\"cards\":[" + card + "]},"
                + "{\"category\":null,\"cardCount\":1,\"cards\":[" + card + "]}]", 200);
        assertTrue(text.startsWith("Categories (2):\n## backend (1)\n#1 [todo] A"));
        assertTrue(text.contains("## (uncategorised) (1)"));
    }

    @Test
    void testCommentsAndProjects() throws Exception {
        assertEquals("1 comment:\n#7 bob 2026-10-19 21:19: hi",
                format("[{\"id\":7,\"author\":\"bob\",\"content\":\"hi\",\"createdAt\":\"2026-10-19T21:19:52\",\"cardId\":1}]", 200));
        assertEquals("2 projects:\n#1 Alpha: first\n#2 Beta",
                format("[{\"id\":1,\"name\":\"Alpha\",\"description\":\"first\",\"cards\":[]},{\"id\":2,\"name\":\"Beta\",\"description\":null,\"cards\":[]}]", 200));
    }

    @Test
    void testEmptyAndUnknownShapes() throws Exception {
        assertEquals("No results.", format("[]", 200));
        assertEquals("OK", LlmTextFormatter.format(null, 200, "/x"));
        assertEquals("{\"a\":1}", format("{\"a\":1}", 200), "unknown shapes fall back to compact JSON");
    }

    @Test
    void testErrors() throws Exception {
        assertEquals("Error 400: A card must belong to a project", format("{\"error\":\"A card must belong to a project\"}", 400));
        assertEquals("Error 404: Not Found (/api/cards/9)", LlmTextFormatter.error(null, 404, "/api/cards/9"));
        assertEquals("Error 404: Not Found (/api/test)", format("{\"timestamp\":\"t\",\"status\":404,\"error\":\"Not Found\",\"path\":\"/api/x\"}", 404));
    }

    @Test
    void testProjectSummary() throws Exception {
        String text = format("{\"projectId\":2,\"projectName\":\"hockey\",\"summary\":\"Three cards open.\","
                + "\"priorities\":\"1. Fix #12\\n2. Then #14\",\"author\":\"claude\",\"updatedAt\":\"2026-12-07T10:15:30.5\"}", 200);
        assertEquals("Project #2 hockey\nUpdated: 2026-12-07 10:15 by claude\nSummary:\nThree cards open.\n"
                + "Suggested priorities:\n1. Fix #12\n2. Then #14", text);

        String empty = format("{\"projectId\":2,\"projectName\":\"hockey\",\"summary\":null,\"priorities\":null,"
                + "\"author\":null,\"updatedAt\":null}", 200);
        assertEquals("Project #2 hockey\nSummary and priorities: not written yet\nSummary:\n(none)\n"
                + "Suggested priorities:\n(none)", empty);
    }

    @Test
    void testBoardSummaryCoversAllProjects() throws Exception {
        String text = format("{\"projectId\":null,\"projectName\":null,\"summary\":\"Two projects active.\","
                + "\"priorities\":null,\"author\":null,\"updatedAt\":\"2026-12-07T10:15:30.5\"}", 200);
        assertEquals("All projects (whole board)\nUpdated: 2026-12-07 10:15\nSummary:\nTwo projects active.\n"
                + "Suggested priorities:\n(none)", text);
    }
}
