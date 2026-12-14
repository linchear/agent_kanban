package com.agentkanban.mcp;

import com.agentkanban.dto.CardDTO;
import com.agentkanban.dto.ProjectSummaryDTO;
import com.agentkanban.model.Comment;
import com.agentkanban.service.AgentService;
import com.agentkanban.service.CardService;
import com.agentkanban.service.ProjectService;
import com.agentkanban.util.DTOMapper;
import com.agentkanban.util.LlmTextFormatter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

/**
 * The tools the board offers over MCP. Each tool calls the same services as the REST API and answers
 * with the compact plain text of {@code ?format=llm}, so an MCP client sees the same thing as an agent
 * using the REST API or the {@code kanban.py} helper.
 *
 * <p>There is deliberately no delete tool and no project management: as in the REST guide, humans
 * manage projects and removing cards stays in the web UI.
 */
@Component
public class McpTools {

    static final String DEFAULT_AUTHOR = "claude";
    static final String STATUSES = "needs-feedback, backlog, todo, in-progress, done, cancel";

    /** Thrown for problems the caller can fix (bad arguments, unknown card); shown to the model as a tool error. */
    public static class ToolException extends RuntimeException {
        public ToolException(String message) {
            super(message);
        }
    }

    /** What a tool produced; {@code changedBoard} tells the endpoint to notify live web clients. */
    public record Result(String text, boolean changedBoard) {}

    @Autowired
    private AgentService agentService;
    @Autowired
    private CardService cardService;
    @Autowired
    private ProjectService projectService;
    @Autowired
    private ObjectMapper mapper;

    // --- tool list ---------------------------------------------------------------------------

    public ArrayNode definitions() {
        ArrayNode tools = mapper.createArrayNode();
        tools.add(tool("list_projects", "List projects",
                "List the projects on the board with their IDs. Every card belongs to a project, so call this first "
                        + "to find the project that matches the repo or product you are working on.",
                true, props(), List.of()));
        tools.add(tool("list_cards", "List cards",
                "List cards, one line each. All filters are optional and combine. Use openOnly to leave out done and "
                        + "cancelled cards (the input for summarizing a project).",
                true, props(
                        "projectId", integer("Only cards in this project"),
                        "status", string("Only cards in this status: " + STATUSES),
                        "owner", string("Only cards owned by this name"),
                        "category", string("Only cards in this category"),
                        "openOnly", bool("Leave out done and cancelled cards")),
                List.of()));
        tools.add(tool("get_card", "Get a card",
                "Show one card in full: description, comments (including a human's reply to a feedback request) and history.",
                true, props("cardId", integer("The card's ID")), List.of("cardId")));
        tools.add(tool("list_categories", "List a project's categories",
                "List a project's categories with their cards. Reuse an existing category name when creating cards.",
                true, props("projectId", integer("The project's ID")), List.of("projectId")));
        tools.add(tool("create_card", "Create a card",
                "Create a card in a project. It starts in backlog; use set_status to move it. Give a short title and put "
                        + "the detail in the description (GitHub-flavoured markdown; the key point first). Pass parentId to make "
                        + "it a sub-task (one level of nesting only; it joins the parent's project).",
                false, props(
                        "title", string("Short card title (max 500 characters)"),
                        "description", string("What needs doing (max 10,000 characters)"),
                        "projectId", integer("The project; optional only when parentId is given"),
                        "category", string("Free-form category such as backend or docs; reuse existing ones"),
                        "owner", string("Who is working on it; defaults to \"" + DEFAULT_AUTHOR + "\""),
                        "parentId", integer("Make this a sub-task of that top-level card")),
                List.of("title")));
        tools.add(tool("set_status", "Move a card",
                "Move a card to another status: " + STATUSES + ". Move cards as work progresses. "
                        + "To get a human's input use ask_for_feedback instead, so the question is recorded.",
                false, props(
                        "cardId", integer("The card's ID"),
                        "status", string("One of: " + STATUSES)),
                List.of("cardId", "status")));
        tools.add(tool("add_comment", "Comment on a card",
                "Add a comment to a card: progress notes, results, or a reply. Use this, not ask_for_feedback, to report progress.",
                false, props(
                        "cardId", integer("The card's ID"),
                        "content", string("The comment (max 10,000 characters)"),
                        "author", string("Who is writing; defaults to \"" + DEFAULT_AUTHOR + "\"")),
                List.of("cardId", "content")));
        tools.add(tool("ask_for_feedback", "Ask a human for feedback",
                "Ask a human a question: adds it as a comment and moves the card to the Needs Feedback lane. Be specific: "
                        + "the decision needed, the options and your default. Then carry on with other work; do not wait. "
                        + "Later, read the reply with get_card (or list the waiting cards with list_cards status=needs-feedback). "
                        + "A human answers with a comment and moves the card out of the lane.",
                false, props(
                        "cardId", integer("The card the question is about"),
                        "question", string("The question for the human"),
                        "author", string("Who is asking; defaults to \"" + DEFAULT_AUTHOR + "\"")),
                List.of("cardId", "question")));
        tools.add(tool("get_summary", "Read the summary and priorities",
                "Read the Summary and Suggested Priorities that humans see above the board, and when they were written. "
                        + "Leave projectId out for the whole board (all projects).",
                true, props("projectId", integer("The project; leave out for the whole board")), List.of()));
        tools.add(tool("write_summary", "Write the summary and priorities",
                "Write the briefing humans read above the board. The summary is an executive summary: what the features are and "
                        + "where the project sits (no card numbers, counts or lane names). The priorities are a numbered list, most "
                        + "important first, each naming the work and why, linking cards as [#15](/card/15). Both are markdown "
                        + "(max 10,000 characters). Only the fields you send change; a blank value clears one. "
                        + "Read all open cards with list_cards openOnly=true before writing. Leave projectId out for the whole board.",
                false, props(
                        "projectId", integer("The project; leave out for the whole board"),
                        "summary", string("Executive summary in markdown"),
                        "priorities", string("Numbered priorities in markdown"),
                        "author", string("Who is writing; defaults to \"" + DEFAULT_AUTHOR + "\"")),
                List.of()));
        return tools;
    }

    // --- tool execution ----------------------------------------------------------------------

    public Result call(String name, JsonNode args) {
        JsonNode a = args == null || args.isNull() ? mapper.createObjectNode() : args;
        if (!a.isObject()) {
            throw new ToolException("Tool arguments must be an object");
        }
        return switch (name) {
            case "list_projects" -> read(projectService.getAllProjects());
            case "list_cards" -> read(cardService.searchCards(optLong(a, "projectId"), optString(a, "status"),
                    optString(a, "owner"), optString(a, "category"), optBool(a, "openOnly")));
            case "get_card" -> read(agentService.getCardDetails(reqLong(a, "cardId")));
            case "list_categories" -> read(cardService.getCategoriesForProject(reqLong(a, "projectId")));
            case "create_card" -> createCard(a);
            case "set_status" -> write(agentService.updateCardStatus(reqLong(a, "cardId"), reqString(a, "status")));
            case "add_comment" -> addComment(a);
            case "ask_for_feedback" -> askForFeedback(a);
            case "get_summary" -> getSummary(a);
            case "write_summary" -> writeSummary(a);
            default -> throw new ToolException("Unknown tool: " + name);
        };
    }

    public boolean isKnown(String name) {
        for (JsonNode t : definitions()) {
            if (t.get("name").asText().equals(name)) {
                return true;
            }
        }
        return false;
    }

    private Result createCard(JsonNode a) {
        String title = reqString(a, "title");
        Long projectId = optLong(a, "projectId");
        Long parentId = optLong(a, "parentId");
        if (projectId == null && parentId == null) {
            throw new ToolException("projectId is required (call list_projects to find it), unless parentId is given");
        }
        String owner = orDefault(optString(a, "owner"), DEFAULT_AUTHOR);
        CardDTO card = agentService.createCard(title, owner, orDefault(optString(a, "description"), ""),
                projectId, optString(a, "category"), parentId);
        return write(card);
    }

    private Result addComment(JsonNode a) {
        Long cardId = reqLong(a, "cardId");
        Comment comment = agentService.addComment(cardId, orDefault(optString(a, "author"), DEFAULT_AUTHOR),
                reqString(a, "content"));
        return new Result("Commented on card #" + cardId + ".\n" + format(toTree(DTOMapper.toCommentDTO(comment))), true);
    }

    private Result askForFeedback(JsonNode a) {
        Long cardId = reqLong(a, "cardId");
        String question = reqString(a, "question");
        // Comment first: if the card does not exist nothing has changed
        agentService.addComment(cardId, orDefault(optString(a, "author"), DEFAULT_AUTHOR), question);
        CardDTO card = agentService.updateCardStatus(cardId, "needs-feedback");
        return new Result("Asked for feedback; card #" + cardId + " is now in needs-feedback. Carry on with other work and "
                + "check back with get_card.\n" + format(toTree(card)), true);
    }

    private Result getSummary(JsonNode a) {
        Long projectId = optLong(a, "projectId");
        ProjectSummaryDTO summary = projectId == null ? projectService.getBoardSummary() : projectService.getSummary(projectId);
        return read(summary);
    }

    private Result writeSummary(JsonNode a) {
        ProjectSummaryDTO update = new ProjectSummaryDTO();
        update.setSummary(optStringKeepBlank(a, "summary"));
        update.setPriorities(optStringKeepBlank(a, "priorities"));
        update.setAuthor(orDefault(optString(a, "author"), DEFAULT_AUTHOR));
        Long projectId = optLong(a, "projectId");
        ProjectSummaryDTO saved = projectId == null
                ? projectService.updateBoardSummary(update)
                : projectService.updateSummary(projectId, update);
        return write(saved);
    }

    // --- results -----------------------------------------------------------------------------

    private Result read(Object dto) {
        return new Result(format(toTree(dto)), false);
    }

    private Result write(Object dto) {
        return new Result("Done.\n" + format(toTree(dto)), true);
    }

    private JsonNode toTree(Object dto) {
        return mapper.valueToTree(dto);
    }

    private static String format(JsonNode node) {
        return LlmTextFormatter.format(node, 200, null);
    }

    // --- argument helpers --------------------------------------------------------------------

    private static String optString(JsonNode a, String key) {
        JsonNode v = a.get(key);
        if (v == null || v.isNull()) {
            return null;
        }
        String s = v.asText().trim();
        return s.isEmpty() ? null : s;
    }

    /** Like optString, but an empty string is kept (it clears a summary field). */
    private static String optStringKeepBlank(JsonNode a, String key) {
        JsonNode v = a.get(key);
        return v == null || v.isNull() ? null : v.asText();
    }

    private static String reqString(JsonNode a, String key) {
        String s = optString(a, key);
        if (s == null) {
            throw new ToolException("Missing required argument: " + key);
        }
        return s;
    }

    private static Long optLong(JsonNode a, String key) {
        JsonNode v = a.get(key);
        if (v == null || v.isNull() || (v.isTextual() && v.asText().isBlank())) {
            return null;
        }
        if (v.isIntegralNumber()) {
            return v.asLong();
        }
        if (v.isTextual()) {
            try {
                return Long.parseLong(v.asText().trim().replaceFirst("^#", ""));
            } catch (NumberFormatException ignored) {
                // fall through
            }
        }
        throw new ToolException(key + " must be an integer ID");
    }

    private static Long reqLong(JsonNode a, String key) {
        Long v = optLong(a, key);
        if (v == null) {
            throw new ToolException("Missing required argument: " + key);
        }
        return v;
    }

    private static boolean optBool(JsonNode a, String key) {
        JsonNode v = a.get(key);
        return v != null && (v.isBoolean() ? v.asBoolean() : "true".equalsIgnoreCase(v.asText()));
    }

    private static String orDefault(String value, String fallback) {
        return value == null ? fallback : value;
    }

    // --- schema helpers ----------------------------------------------------------------------

    private ObjectNode tool(String name, String title, String description, boolean readOnly,
                            ObjectNode properties, List<String> required) {
        ObjectNode t = mapper.createObjectNode();
        t.put("name", name);
        t.put("title", title);
        t.put("description", description);
        ObjectNode schema = t.putObject("inputSchema");
        schema.put("type", "object");
        schema.set("properties", properties);
        ArrayNode req = schema.putArray("required");
        required.forEach(req::add);
        ObjectNode hints = t.putObject("annotations");
        hints.put("readOnlyHint", readOnly);
        hints.put("destructiveHint", false); // nothing here deletes or overwrites a card
        hints.put("idempotentHint", readOnly);
        hints.put("openWorldHint", false);
        return t;
    }

    private ObjectNode props(Object... nameAndSchema) {
        ObjectNode props = mapper.createObjectNode();
        List<Object> pairs = new ArrayList<>(List.of(nameAndSchema));
        for (int i = 0; i + 1 < pairs.size(); i += 2) {
            props.set((String) pairs.get(i), (JsonNode) pairs.get(i + 1));
        }
        return props;
    }

    private ObjectNode integer(String description) {
        return mapper.valueToTree(Map.of("type", "integer", "description", description));
    }

    private ObjectNode string(String description) {
        return mapper.valueToTree(Map.of("type", "string", "description", description));
    }

    private ObjectNode bool(String description) {
        return mapper.valueToTree(Map.of("type", "boolean", "description", description));
    }
}
