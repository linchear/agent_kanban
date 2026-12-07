package com.agentkanban.util;

import com.fasterxml.jackson.databind.JsonNode;

import java.util.ArrayList;
import java.util.List;

/**
 * Renders the API's JSON responses as compact plain text for LLM agents (requested with
 * {@code ?format=llm}). Cards, comments, projects and categories are recognised by their fields;
 * anything else falls back to minified JSON. The output has no quoting, nesting or noise, so it costs
 * far fewer tokens than pretty-printed JSON and is easy to read.
 */
public final class LlmTextFormatter {

    private static final int LIST_DESCRIPTION_MAX = 160;

    private LlmTextFormatter() {}

    public static String format(JsonNode root, int httpStatus, String path) {
        if (httpStatus >= 400) {
            return error(root, httpStatus, path);
        }
        if (root == null || root.isNull() || root.isMissingNode()) {
            return "OK";
        }
        if (root.isArray()) {
            return array(root);
        }
        if (isProjectSummary(root)) {
            return projectSummary(root);
        }
        if (isCard(root)) {
            return cardDetail(root);
        }
        if (isComment(root)) {
            return commentLine(root);
        }
        if (isProject(root)) {
            return projectDetail(root);
        }
        return root.toString();
    }

    /** Text for an error response with no (or a non-JSON) body. */
    public static String error(JsonNode root, int httpStatus, String path) {
        String message = null;
        if (root != null && root.isObject()) {
            message = text(root, "error");
            if (root.has("message") && !text(root, "message").isEmpty()) {
                message += ": " + text(root, "message");
            }
        }
        if (message == null || message.isEmpty()) {
            message = reason(httpStatus);
        }
        return "Error " + httpStatus + ": " + message + (path != null && httpStatus == 404 ? " (" + path + ")" : "");
    }

    private static String reason(int status) {
        org.springframework.http.HttpStatus resolved = org.springframework.http.HttpStatus.resolve(status);
        return resolved != null ? resolved.getReasonPhrase() : "request failed";
    }

    // --- shape detection ---------------------------------------------------------------------

    private static boolean isCard(JsonNode n) {
        return n.isObject() && n.has("projectId") && n.has("owner") && n.has("description");
    }

    private static boolean isComment(JsonNode n) {
        return n.isObject() && n.has("author") && n.has("content");
    }

    private static boolean isProject(JsonNode n) {
        return n.isObject() && n.has("name") && n.has("description") && !n.has("owner");
    }

    private static boolean isProjectSummary(JsonNode n) {
        return n.isObject() && n.has("projectId") && n.has("summary") && n.has("priorities");
    }

    private static boolean isCategory(JsonNode n) {
        return n.isObject() && n.has("category") && n.has("cardCount") && n.has("cards");
    }

    // --- lists -------------------------------------------------------------------------------

    private static String array(JsonNode arr) {
        if (arr.isEmpty()) {
            return "No results.";
        }
        JsonNode first = arr.get(0);
        List<String> lines = new ArrayList<>();
        if (isCategory(first)) {
            lines.add("Categories (" + arr.size() + "):");
            for (JsonNode c : arr) {
                String name = c.get("category").isNull() ? "(uncategorised)" : c.get("category").asText();
                lines.add("## " + name + " (" + c.get("cardCount").asInt() + ")");
                for (JsonNode card : c.get("cards")) {
                    cardLine(card, lines);
                }
            }
        } else if (isCard(first)) {
            lines.add(arr.size() + " card" + (arr.size() == 1 ? "" : "s") + ":");
            for (JsonNode card : arr) {
                cardLine(card, lines);
            }
        } else if (isComment(first)) {
            lines.add(arr.size() + " comment" + (arr.size() == 1 ? "" : "s") + ":");
            for (JsonNode c : arr) {
                lines.add(commentLine(c));
            }
        } else if (isProject(first)) {
            lines.add(arr.size() + " project" + (arr.size() == 1 ? "" : "s") + ":");
            for (JsonNode p : arr) {
                lines.add(projectLine(p));
            }
        } else {
            return arr.toString();
        }
        return String.join("\n", lines);
    }

    // --- single items ------------------------------------------------------------------------

    /** One card on one line, followed by an indented, truncated description line. */
    private static void cardLine(JsonNode c, List<String> out) {
        StringBuilder sb = new StringBuilder();
        sb.append('#').append(c.path("id").asText()).append(" [").append(status(c)).append("] ").append(title(c));
        sb.append(" | project ").append(c.path("projectId").asText());
        if (!text(c, "category").isEmpty()) sb.append(" | category ").append(text(c, "category"));
        if (!text(c, "owner").isEmpty()) sb.append(" | owner ").append(text(c, "owner"));
        if (!c.path("parentId").isNull() && c.has("parentId")) sb.append(" | parent #").append(c.path("parentId").asText());
        out.add(sb.toString());
        String description = text(c, "description");
        if (!description.isEmpty() && !description.equals(title(c))) {
            out.add("    " + truncate(oneLine(description), LIST_DESCRIPTION_MAX));
        }
    }

    private static String cardDetail(JsonNode c) {
        List<String> lines = new ArrayList<>();
        lines.add("Card #" + c.path("id").asText() + ": " + title(c));
        lines.add("Status: " + status(c));
        lines.add("Project: " + c.path("projectId").asText());
        lines.add("Category: " + (text(c, "category").isEmpty() ? "(none)" : text(c, "category")));
        lines.add("Owner: " + text(c, "owner"));
        if (c.has("parentId") && !c.get("parentId").isNull()) {
            lines.add("Parent: #" + c.get("parentId").asText());
        }
        lines.add("Created: " + date(text(c, "createdAt")) + " | Updated: " + date(text(c, "updatedAt")));
        lines.add("Description:");
        lines.add(text(c, "description").isEmpty() ? "(none)" : text(c, "description"));

        JsonNode comments = c.path("comments");
        if (comments.isArray() && !comments.isEmpty()) {
            lines.add("Comments (" + comments.size() + "):");
            for (JsonNode cm : comments) {
                lines.add("- " + commentLine(cm).replace("\n", "\n  "));
            }
        }
        JsonNode history = c.path("history");
        if (history.isArray() && !history.isEmpty()) {
            lines.add("History:");
            for (JsonNode h : history) {
                String from = text(h, "oldValue");
                String to = text(h, "newValue");
                String change = from.isEmpty() && to.isEmpty() ? "" : from.isEmpty() ? " -> " + to : " " + from + " -> " + (to.isEmpty() ? "-" : to);
                lines.add("- " + date(text(h, "timestamp")) + " " + text(h, "action") + change);
            }
        }
        return String.join("\n", lines);
    }

    private static String commentLine(JsonNode c) {
        return "#" + c.path("id").asText() + " " + text(c, "author") + " " + date(text(c, "createdAt")) + ": "
                + text(c, "content");
    }

    private static String projectLine(JsonNode p) {
        String line = "#" + p.path("id").asText() + " " + text(p, "name");
        if (!text(p, "description").isEmpty()) line += ": " + text(p, "description");
        return line;
    }

    /** A project's briefing for humans: the stored summary and suggested priorities (markdown). */
    private static String projectSummary(JsonNode s) {
        List<String> lines = new ArrayList<>();
        lines.add(text(s, "projectId").isEmpty()
                ? "All projects (whole board)"
                : "Project #" + text(s, "projectId") + " " + text(s, "projectName"));
        if (text(s, "updatedAt").isEmpty()) {
            lines.add("Summary and priorities: not written yet");
        } else {
            lines.add("Updated: " + date(text(s, "updatedAt"))
                    + (text(s, "author").isEmpty() ? "" : " by " + text(s, "author")));
        }
        lines.add("Summary:");
        lines.add(text(s, "summary").isEmpty() ? "(none)" : text(s, "summary"));
        lines.add("Suggested priorities:");
        lines.add(text(s, "priorities").isEmpty() ? "(none)" : text(s, "priorities"));
        return String.join("\n", lines);
    }

    private static String projectDetail(JsonNode p) {
        List<String> lines = new ArrayList<>();
        lines.add("Project " + projectLine(p));
        JsonNode cards = p.path("cards");
        if (cards.isArray() && !cards.isEmpty()) {
            lines.add(cards.size() + " cards:");
            for (JsonNode card : cards) {
                cardLine(card, lines);
            }
        }
        return String.join("\n", lines);
    }

    // --- helpers -----------------------------------------------------------------------------

    private static String title(JsonNode c) {
        String title = text(c, "title");
        return title.isEmpty() ? truncate(oneLine(text(c, "description")), 80) : title;
    }

    private static String status(JsonNode c) {
        String status = text(c, "status");
        return status.isEmpty() ? "backlog" : status;
    }

    private static String text(JsonNode n, String field) {
        JsonNode v = n.path(field);
        return v.isMissingNode() || v.isNull() ? "" : v.asText();
    }

    /** 2026-10-19T21:19:52.157892 -> 2026-10-19 21:19 */
    private static String date(String iso) {
        if (iso == null || iso.isEmpty()) return "-";
        String d = iso.replace('T', ' ');
        return d.length() > 16 ? d.substring(0, 16) : d;
    }

    private static String oneLine(String s) {
        return s.replaceAll("\\s+", " ").trim();
    }

    private static String truncate(String s, int max) {
        return s.length() > max ? s.substring(0, max).trim() + "..." : s;
    }
}
