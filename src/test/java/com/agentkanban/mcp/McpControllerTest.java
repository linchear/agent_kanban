package com.agentkanban.mcp;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;

import java.util.stream.StreamSupport;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/** Drives the MCP endpoint end to end against the real services on an in-memory database. */
@SpringBootTest(properties = {
        "spring.datasource.url=jdbc:h2:mem:mcptest;DB_CLOSE_DELAY=-1",
        "agentkanban.mcp.allowed-origins=http://trusted.example"
})
@AutoConfigureMockMvc
@DirtiesContext
class McpControllerTest {

    @Autowired
    private MockMvc mvc;
    @Autowired
    private ObjectMapper mapper;

    private long projectId;
    private int nextId = 1;

    @BeforeEach
    void createProject() throws Exception {
        MvcResult created = mvc.perform(post("/api/projects").contentType(MediaType.APPLICATION_JSON)
                .content("{\"name\":\"Demo " + System.nanoTime() + "\",\"description\":\"test project\"}"))
                .andExpect(status().isCreated()).andReturn();
        projectId = mapper.readTree(created.getResponse().getContentAsString()).get("id").asLong();
    }

    // --- protocol ----------------------------------------------------------------------------

    @Test
    void initializeAgreesToTheClientsProtocolVersionAndAdvertisesTools() throws Exception {
        JsonNode result = rpc("initialize", "{\"protocolVersion\":\"2025-03-26\",\"capabilities\":{},"
                + "\"clientInfo\":{\"name\":\"test\",\"version\":\"1\"}}").get("result");
        assertEquals("2025-03-26", result.get("protocolVersion").asText());
        assertEquals("agent-kanban", result.get("serverInfo").get("name").asText());
        assertTrue(result.get("capabilities").has("tools"));
        assertTrue(result.get("instructions").asText().contains("list_projects"));
    }

    @Test
    void initializeOffersTheLatestVersionWhenTheClientsIsUnknown() throws Exception {
        JsonNode result = rpc("initialize", "{\"protocolVersion\":\"1999-01-01\"}").get("result");
        assertEquals(McpController.LATEST_PROTOCOL, result.get("protocolVersion").asText());
    }

    @Test
    void toolsListDescribesEveryToolWithASchemaAndAnnotations() throws Exception {
        JsonNode tools = rpc("tools/list", null).get("result").get("tools");
        assertEquals(10, tools.size());
        for (JsonNode tool : tools) {
            assertEquals("object", tool.get("inputSchema").get("type").asText(), tool.get("name").asText());
            assertTrue(tool.get("annotations").has("readOnlyHint"));
            assertFalse(tool.get("annotations").get("destructiveHint").asBoolean());
        }
        assertTrue(names(tools).contains("ask_for_feedback"));
        assertFalse(names(tools).contains("delete_card"), "deleting stays in the web UI");
    }

    @Test
    void notificationsAreAcceptedWithoutABody() throws Exception {
        mvc.perform(post("/mcp").contentType(MediaType.APPLICATION_JSON)
                .content("{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}"))
                .andExpect(status().isAccepted());
    }

    @Test
    void pingAnswersWithAnEmptyResult() throws Exception {
        assertTrue(rpc("ping", null).get("result").isEmpty());
    }

    @Test
    void unknownMethodsAndToolsAreProtocolErrors() throws Exception {
        assertEquals(-32601, rpc("resources/list", null).get("error").get("code").asInt());
        assertEquals(-32602, rpc("tools/call", "{\"name\":\"no_such_tool\"}").get("error").get("code").asInt());
    }

    @Test
    void malformedJsonIsAParseError() throws Exception {
        MvcResult r = mvc.perform(post("/mcp").contentType(MediaType.APPLICATION_JSON).content("{nope"))
                .andExpect(status().isOk()).andReturn();
        assertEquals(-32700, mapper.readTree(r.getResponse().getContentAsString()).get("error").get("code").asInt());
    }

    @Test
    void batchesAreAnsweredInOneArray() throws Exception {
        MvcResult r = mvc.perform(post("/mcp").contentType(MediaType.APPLICATION_JSON)
                .content("[{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"},"
                        + "{\"jsonrpc\":\"2.0\",\"method\":\"notifications/initialized\"}]"))
                .andExpect(status().isOk()).andReturn();
        JsonNode body = mapper.readTree(r.getResponse().getContentAsString());
        assertEquals(1, body.size());
        assertEquals(1, body.get(0).get("id").asInt());
    }

    @Test
    void getIsNotAllowedBecauseThereIsNoServerStream() throws Exception {
        mvc.perform(get("/mcp")).andExpect(status().isMethodNotAllowed());
    }

    // --- origin ------------------------------------------------------------------------------

    @Test
    void browserOriginsAreRefusedUnlessListed() throws Exception {
        String ping = "{\"jsonrpc\":\"2.0\",\"id\":1,\"method\":\"ping\"}";
        mvc.perform(post("/mcp").header("Origin", "http://evil.example").contentType(MediaType.APPLICATION_JSON).content(ping))
                .andExpect(status().isForbidden());
        mvc.perform(post("/mcp").header("Origin", "http://trusted.example").contentType(MediaType.APPLICATION_JSON).content(ping))
                .andExpect(status().isOk());
    }

    // --- tools -------------------------------------------------------------------------------

    @Test
    void cardLifecycleThroughTheTools() throws Exception {
        String created = text(call("create_card", "{\"projectId\":" + projectId
                + ",\"title\":\"Add login page\",\"description\":\"Email form\",\"category\":\"frontend\"}"));
        assertTrue(created.contains("Add login page"), created);
        long cardId = firstCardId(call("list_cards", "{\"projectId\":" + projectId + "}"));

        assertTrue(text(call("set_status", "{\"cardId\":" + cardId + ",\"status\":\"in-progress\"}")).contains("in-progress"));
        assertTrue(text(call("add_comment", "{\"cardId\":" + cardId + ",\"content\":\"Form done\"}")).contains("Form done"));

        String card = text(call("get_card", "{\"cardId\":" + cardId + "}"));
        assertTrue(card.contains("Form done"), card);
        assertTrue(card.contains("claude"), "default author and owner");

        assertTrue(text(call("list_cards", "{\"projectId\":" + projectId + ",\"status\":\"in-progress\"}")).contains("Add login page"));
        assertTrue(text(call("list_cards", "{\"projectId\":" + projectId + ",\"status\":\"done\"}")).contains("No results"));
        assertTrue(text(call("list_categories", "{\"projectId\":" + projectId + "}")).contains("frontend"));
    }

    @Test
    void askForFeedbackCommentsAndMovesTheCardToTheNeedsFeedbackLane() throws Exception {
        call("create_card", "{\"projectId\":" + projectId + ",\"title\":\"Pick a login method\"}");
        long cardId = firstCardId(call("list_cards", "{\"projectId\":" + projectId + "}"));

        JsonNode asked = call("ask_for_feedback", "{\"cardId\":" + cardId + ",\"question\":\"Email or username?\"}");
        assertFalse(asked.get("isError").asBoolean());
        assertTrue(text(asked).contains("needs-feedback"));

        String card = text(call("get_card", "{\"cardId\":" + cardId + "}"));
        assertTrue(card.contains("needs-feedback"), card);
        assertTrue(card.contains("Email or username?"), card);
        assertTrue(text(call("list_cards", "{\"status\":\"needs-feedback\",\"projectId\":" + projectId + "}"))
                .contains("Pick a login method"));
    }

    @Test
    void subTasksJoinTheirParentsProject() throws Exception {
        call("create_card", "{\"projectId\":" + projectId + ",\"title\":\"Parent\"}");
        long parent = firstCardId(call("list_cards", "{\"projectId\":" + projectId + "}"));
        JsonNode child = call("create_card", "{\"parentId\":" + parent + ",\"title\":\"Child\"}");
        assertFalse(child.get("isError").asBoolean(), text(child));
        assertTrue(text(call("list_cards", "{\"projectId\":" + projectId + "}")).contains("Child"));
    }

    @Test
    void writingAndReadingTheSummary() throws Exception {
        JsonNode written = call("write_summary", "{\"projectId\":" + projectId
                + ",\"summary\":\"Login works.\",\"priorities\":\"1. Ship it\"}");
        assertFalse(written.get("isError").asBoolean(), text(written));
        String read = text(call("get_summary", "{\"projectId\":" + projectId + "}"));
        assertTrue(read.contains("Login works."), read);
        assertTrue(read.contains("1. Ship it"), read);

        JsonNode board = call("write_summary", "{\"summary\":\"Whole board is fine.\"}");
        assertFalse(board.get("isError").asBoolean(), text(board));
        assertTrue(text(call("get_summary", "{}")).contains("Whole board is fine."));
    }

    @Test
    void problemsComeBackAsToolErrorsNotProtocolErrors() throws Exception {
        assertToolError(call("create_card", "{\"title\":\"No project\"}"), "projectId");
        assertToolError(call("create_card", "{\"projectId\":999999,\"title\":\"Nowhere\"}"), "Project not found");
        assertToolError(call("create_card", "{\"projectId\":" + projectId + "}"), "title");
        assertToolError(call("set_status", "{\"cardId\":999999,\"status\":\"done\"}"), "not found");
        assertToolError(call("set_status", "{\"cardId\":1,\"status\":\"finished\"}"), "Invalid status");
        assertToolError(call("get_card", "{\"cardId\":\"abc\"}"), "integer");
        assertToolError(call("ask_for_feedback", "{\"cardId\":999999,\"question\":\"?\"}"), "not found");
        assertToolError(call("write_summary", "{\"projectId\":" + projectId + "}"), "summary");
    }

    // --- helpers -----------------------------------------------------------------------------

    private JsonNode rpc(String method, String params) throws Exception {
        String body = "{\"jsonrpc\":\"2.0\",\"id\":" + nextId++ + ",\"method\":\"" + method + "\""
                + (params == null ? "" : ",\"params\":" + params) + "}";
        MvcResult r = mvc.perform(post("/mcp").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk()).andReturn();
        return mapper.readTree(r.getResponse().getContentAsString());
    }

    /** Calls a tool and returns its result object (content + isError). */
    private JsonNode call(String tool, String arguments) throws Exception {
        JsonNode response = rpc("tools/call", "{\"name\":\"" + tool + "\",\"arguments\":" + arguments + "}");
        assertFalse(response.has("error"), "protocol error: " + response);
        return response.get("result");
    }

    private static String text(JsonNode toolResult) {
        return toolResult.get("content").get(0).get("text").asText();
    }

    private static void assertToolError(JsonNode toolResult, String expectedFragment) {
        assertTrue(toolResult.get("isError").asBoolean(), text(toolResult));
        assertTrue(text(toolResult).contains(expectedFragment), text(toolResult));
    }

    /** The ID of the first card in a list_cards answer ("#12 [backlog] ..."). */
    private static long firstCardId(JsonNode listResult) {
        java.util.regex.Matcher m = java.util.regex.Pattern.compile("(?m)^#(\\d+) ").matcher(text(listResult));
        assertTrue(m.find(), text(listResult));
        return Long.parseLong(m.group(1));
    }

    private static java.util.List<String> names(JsonNode tools) {
        return StreamSupport.stream(tools.spliterator(), false).map(t -> t.get("name").asText()).toList();
    }
}
