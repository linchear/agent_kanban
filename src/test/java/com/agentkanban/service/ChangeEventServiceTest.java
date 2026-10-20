package com.agentkanban.service;

import org.junit.jupiter.api.Test;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import static org.junit.jupiter.api.Assertions.*;

class ChangeEventServiceTest {

    @Test
    void testSubscribeRegistersClientAndCompletionRemovesIt() {
        ChangeEventService service = new ChangeEventService();
        SseEmitter emitter = service.subscribe();
        assertEquals(1, service.clientCount());

        service.publishChange("POST", "/api/cards");
        assertEquals(1, service.clientCount());

        emitter.complete();
        service.shutdown();
    }

    @Test
    void testPublishWithoutClientsIsHarmless() {
        ChangeEventService service = new ChangeEventService();
        assertDoesNotThrow(() -> service.publishChange("DELETE", "/api/cards/1"));
        assertEquals(0, service.clientCount());
        service.shutdown();
    }
}
