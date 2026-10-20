package com.agentkanban.controller;

import com.agentkanban.service.ChangeEventService;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.CrossOrigin;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

@RestController
@CrossOrigin(origins = "*")
public class ChangeEventController {

    @Autowired
    private ChangeEventService changeEventService;

    // Server-Sent Events stream: emits a "change" event whenever a card, comment or project changes
    @GetMapping(path = "/api/events", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public SseEmitter events() {
        return changeEventService.subscribe();
    }
}
