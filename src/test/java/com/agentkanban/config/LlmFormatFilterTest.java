package com.agentkanban.config;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.http.ResponseEntity;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Map;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.content;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.header;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

class LlmFormatFilterTest {

    @RestController
    static class SampleController {
        @GetMapping("/api/sample")
        public List<Map<String, Object>> sample() {
            return List.of(Map.of("id", 1, "author", "bob", "content", "hi", "createdAt", "2026-10-19T21:19:52", "cardId", 1));
        }

        @GetMapping("/api/missing")
        public ResponseEntity<Void> missing() {
            return ResponseEntity.notFound().build();
        }

        @GetMapping("/api/bad")
        public ResponseEntity<Map<String, String>> bad() {
            return ResponseEntity.badRequest().body(Map.of("error", "nope"));
        }

        @GetMapping("/other/sample")
        public Map<String, Integer> other() {
            return Map.of("a", 1);
        }
    }

    private MockMvc mvc;

    @BeforeEach
    void setUp() {
        mvc = MockMvcBuilders.standaloneSetup(new SampleController()).addFilters(new LlmFormatFilter()).build();
    }

    @Test
    void testJsonIsUnchangedWithoutTheParameter() throws Exception {
        mvc.perform(get("/api/sample"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "application/json"))
                .andExpect(content().string(org.hamcrest.Matchers.startsWith("[{")));
    }

    @Test
    void testPlainTextWithFormatLlm() throws Exception {
        mvc.perform(get("/api/sample").param("format", "llm"))
                .andExpect(status().isOk())
                .andExpect(header().string("Content-Type", "text/plain;charset=UTF-8"))
                .andExpect(content().string("1 comment:\n#1 bob 2026-10-19 21:19: hi"));
    }

    @Test
    void testErrorsKeepTheirStatusCodeButBecomeText() throws Exception {
        mvc.perform(get("/api/bad").param("format", "llm"))
                .andExpect(status().isBadRequest())
                .andExpect(content().string("Error 400: nope"));
        mvc.perform(get("/api/missing").param("format", "llm"))
                .andExpect(status().isNotFound())
                .andExpect(content().string("Error 404: Not Found (/api/missing)"));
    }

    @Test
    void testOnlyApiPathsAndOnlyTheLlmValueAreConverted() throws Exception {
        mvc.perform(get("/other/sample").param("format", "llm")).andExpect(content().string("{\"a\":1}"));
        mvc.perform(get("/api/sample").param("format", "json"))
                .andExpect(header().string("Content-Type", "application/json"));
    }
}
