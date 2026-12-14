package com.agentkanban.mcp;

import com.agentkanban.service.ChangeEventService;
import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.Arrays;
import java.util.List;
import java.util.Set;

/**
 * A Model Context Protocol server for the board, so MCP clients (Claude Desktop, claude.ai, other agents)
 * can read and update it without the {@code kanban.py} helper.
 *
 * <p>It implements the "Streamable HTTP" transport in its simplest, stateless form: every JSON-RPC
 * message is a {@code POST /mcp} answered with a plain JSON body (or {@code 202} for notifications).
 * There are no sessions and no server-to-client stream, which is all a request/response tool server needs.
 *
 * <p>The board has no authentication (it relies on the private network), and this endpoint inherits that.
 * Browsers are kept out: a request carrying an {@code Origin} header is refused unless that origin is
 * listed in {@code agentkanban.mcp.allowed-origins}, which protects against DNS-rebinding from web pages.
 * MCP clients that are not browsers send no {@code Origin}.
 */
@RestController
public class McpController {

    static final String LATEST_PROTOCOL = "2025-06-18";
    private static final List<String> SUPPORTED_PROTOCOLS = List.of(LATEST_PROTOCOL, "2025-03-26", "2024-11-05");

    private static final int PARSE_ERROR = -32700;
    private static final int INVALID_REQUEST = -32600;
    private static final int METHOD_NOT_FOUND = -32601;
    private static final int INVALID_PARAMS = -32602;
    private static final int INTERNAL_ERROR = -32603;

    private static final String INSTRUCTIONS = """
            Agent Kanban: a board where agents track their work and ask humans for input.
            - Every card belongs to a project. Call list_projects first and use the project that matches the repo or product you are working on; do not create or pick unrelated projects.
            - Cards start in backlog. Move them with set_status as work progresses (todo, in-progress, done). Use add_comment for progress notes.
            - When you need a human's decision, call ask_for_feedback with a specific question, your options and your default, then carry on with other work. Read the reply later with get_card.
            - When asked to summarize or prioritize, read the open cards with list_cards openOnly=true and then call write_summary.""";

    @Autowired
    private McpTools tools;
    @Autowired
    private ChangeEventService changeEventService;
    @Autowired
    private ObjectMapper mapper;

    @Value("${agentkanban.mcp.allowed-origins:}")
    private String allowedOrigins;

    @PostMapping(value = "/mcp", consumes = MediaType.ALL_VALUE)
    public ResponseEntity<?> handle(@RequestBody String body, HttpServletRequest request) {
        if (!originAllowed(request.getHeader("Origin"))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body("Origin not allowed");
        }

        JsonNode message;
        try {
            message = mapper.readTree(body);
        } catch (JsonProcessingException e) {
            return json(errorResponse(null, PARSE_ERROR, "Parse error"));
        }

        if (message != null && message.isArray()) { // JSON-RPC batch (older protocol versions)
            ArrayNode responses = mapper.createArrayNode();
            for (JsonNode single : message) {
                ObjectNode response = process(single);
                if (response != null) {
                    responses.add(response);
                }
            }
            return responses.isEmpty() ? ResponseEntity.accepted().build() : json(responses);
        }

        ObjectNode response = process(message);
        return response == null ? ResponseEntity.accepted().build() : json(response);
    }

    /** This server never opens a stream to the client, which the transport allows it to say with 405. */
    @GetMapping("/mcp")
    public ResponseEntity<String> noStream() {
        return ResponseEntity.status(HttpStatus.METHOD_NOT_ALLOWED).header("Allow", "POST")
                .body("This MCP server only accepts POST");
    }

    // --- JSON-RPC ----------------------------------------------------------------------------

    /** Handles one message; null means nothing to send back (a notification or a client response). */
    private ObjectNode process(JsonNode msg) {
        if (msg == null || !msg.isObject() || !msg.path("jsonrpc").asText().equals("2.0")) {
            return errorResponse(null, INVALID_REQUEST, "Invalid request");
        }
        boolean hasId = msg.has("id") && !msg.get("id").isNull();
        JsonNode id = msg.get("id");
        if (!msg.has("method")) {
            return null; // a response to something we never sent
        }
        String method = msg.get("method").asText();
        JsonNode params = msg.path("params");

        if (!hasId) {
            return null; // notifications (initialized, cancelled, ...) need no answer
        }
        try {
            return switch (method) {
                case "initialize" -> result(id, initialize(params));
                case "ping" -> result(id, mapper.createObjectNode());
                case "tools/list" -> result(id, mapper.createObjectNode().set("tools", tools.definitions()));
                case "tools/call" -> callTool(id, params);
                default -> errorResponse(id, METHOD_NOT_FOUND, "Method not found: " + method);
            };
        } catch (RuntimeException e) {
            return errorResponse(id, INTERNAL_ERROR, "Internal error");
        }
    }

    private ObjectNode initialize(JsonNode params) {
        String requested = params.path("protocolVersion").asText("");
        ObjectNode result = mapper.createObjectNode();
        // Agree to the client's version when we speak it, else offer our latest and let the client decide
        result.put("protocolVersion", SUPPORTED_PROTOCOLS.contains(requested) ? requested : LATEST_PROTOCOL);
        result.putObject("capabilities").putObject("tools").put("listChanged", false);
        ObjectNode info = result.putObject("serverInfo");
        info.put("name", "agent-kanban");
        info.put("title", "Agent Kanban");
        info.put("version", "0.0.1");
        result.put("instructions", INSTRUCTIONS);
        return result;
    }

    private ObjectNode callTool(JsonNode id, JsonNode params) {
        String name = params.path("name").asText("");
        if (name.isEmpty() || !tools.isKnown(name)) {
            return errorResponse(id, INVALID_PARAMS, "Unknown tool: " + name);
        }
        ObjectNode result = mapper.createObjectNode();
        try {
            McpTools.Result outcome = tools.call(name, params.get("arguments"));
            result.putArray("content").addObject().put("type", "text").put("text", outcome.text());
            result.put("isError", false);
            if (outcome.changedBoard()) {
                changeEventService.publishChange("POST", "/mcp");
            }
        } catch (McpTools.ToolException | IllegalArgumentException e) {
            return toolError(id, result, e.getMessage());
        } catch (RuntimeException e) {
            // Services signal "not found" and the like with plain runtime exceptions whose message is for the caller
            return toolError(id, result, e.getMessage() != null ? e.getMessage() : "The request failed");
        }
        return result(id, result);
    }

    private ObjectNode toolError(JsonNode id, ObjectNode result, String message) {
        result.putArray("content").addObject().put("type", "text").put("text", "Error: " + message);
        result.put("isError", true);
        return result(id, result);
    }

    // --- helpers -----------------------------------------------------------------------------

    private ObjectNode result(JsonNode id, JsonNode result) {
        ObjectNode response = mapper.createObjectNode();
        response.put("jsonrpc", "2.0");
        response.set("id", id);
        response.set("result", result);
        return response;
    }

    private ObjectNode errorResponse(JsonNode id, int code, String message) {
        ObjectNode response = mapper.createObjectNode();
        response.put("jsonrpc", "2.0");
        if (id == null) {
            response.putNull("id");
        } else {
            response.set("id", id);
        }
        ObjectNode error = response.putObject("error");
        error.put("code", code);
        error.put("message", message);
        return response;
    }

    private ResponseEntity<JsonNode> json(JsonNode body) {
        return ResponseEntity.ok().contentType(MediaType.APPLICATION_JSON).body(body);
    }

    private boolean originAllowed(String origin) {
        if (origin == null || origin.isBlank()) {
            return true; // not a browser
        }
        Set<String> allowed = Set.copyOf(Arrays.stream(allowedOrigins.split(","))
                .map(String::trim).filter(s -> !s.isEmpty()).toList());
        return allowed.contains(origin.trim());
    }
}
