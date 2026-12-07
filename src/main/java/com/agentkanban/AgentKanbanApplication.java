package com.agentkanban;

import java.util.TimeZone;

import org.springframework.boot.SpringApplication;
import org.springframework.boot.autoconfigure.SpringBootApplication;

@SpringBootApplication
public class AgentKanbanApplication {
    public static void main(String[] args) {
        // Timestamps are stored and sent without a zone; pin the clock to UTC so that they mean the same
        // thing on every host (the front end converts them to the viewer's own time zone)
        TimeZone.setDefault(TimeZone.getTimeZone("UTC"));
        SpringApplication.run(AgentKanbanApplication.class, args);
    }
}