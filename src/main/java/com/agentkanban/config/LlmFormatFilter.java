package com.agentkanban.config;

import com.agentkanban.util.LlmTextFormatter;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;
import org.springframework.web.util.ContentCachingResponseWrapper;

import java.io.IOException;
import java.nio.charset.StandardCharsets;

/**
 * Adds {@code ?format=llm} to every API endpoint: the JSON response is replaced by a compact plain-text
 * rendering that is cheaper and easier for an LLM agent to read. Without the parameter nothing changes.
 */
@Component
public class LlmFormatFilter extends OncePerRequestFilter {

    public static final String PARAM = "format";
    public static final String VALUE = "llm";

    private final ObjectMapper mapper = new ObjectMapper();

    @Override
    protected boolean shouldNotFilter(HttpServletRequest request) {
        String path = request.getRequestURI();
        return !path.startsWith("/api/")
                || path.equals("/api/events") // the event stream must not be buffered
                || !VALUE.equalsIgnoreCase(request.getParameter(PARAM));
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request, HttpServletResponse response, FilterChain chain)
            throws ServletException, IOException {
        ContentCachingResponseWrapper wrapper = new ContentCachingResponseWrapper(response);
        try {
            chain.doFilter(request, wrapper);
            convert(request, wrapper);
        } finally {
            wrapper.copyBodyToResponse();
        }
    }

    private void convert(HttpServletRequest request, ContentCachingResponseWrapper wrapper) throws IOException {
        int status = wrapper.getStatus();
        byte[] body = wrapper.getContentAsByteArray();
        String contentType = wrapper.getContentType();
        boolean json = contentType != null && contentType.startsWith("application/json");

        String text;
        if (body.length > 0 && json) {
            JsonNode node = mapper.readTree(body);
            text = LlmTextFormatter.format(node, status, request.getRequestURI());
        } else if (body.length == 0 && status >= 400) {
            text = LlmTextFormatter.error(null, status, request.getRequestURI());
        } else {
            return; // 204/empty success, or a body that is not JSON: leave as is
        }
        wrapper.resetBuffer();
        wrapper.setContentType("text/plain;charset=UTF-8");
        wrapper.getOutputStream().write(text.getBytes(StandardCharsets.UTF_8));
    }
}
