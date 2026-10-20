package com.agentkanban.service;

import jakarta.annotation.PreDestroy;
import org.springframework.context.event.ContextClosedEvent;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.web.servlet.mvc.method.annotation.SseEmitter;

import java.io.IOException;
import java.util.List;
import java.util.concurrent.CopyOnWriteArrayList;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;

/**
 * Pushes "something changed" notifications to connected web clients over
 * Server-Sent Events, so the UI can refresh as soon as the board changes.
 */
@Service
public class ChangeEventService {

    private static final long HEARTBEAT_SECONDS = 20;

    private final List<SseEmitter> emitters = new CopyOnWriteArrayList<>();
    private final ScheduledExecutorService heartbeat = Executors.newSingleThreadScheduledExecutor(r -> {
        Thread t = new Thread(r, "sse-heartbeat");
        t.setDaemon(true);
        return t;
    });

    public ChangeEventService() {
        // Comment lines keep idle connections open through proxies and let dead clients be noticed
        heartbeat.scheduleAtFixedRate(() -> send(emitter -> emitter.send(SseEmitter.event().comment("keep-alive"))),
                HEARTBEAT_SECONDS, HEARTBEAT_SECONDS, TimeUnit.SECONDS);
    }

    /** Register a new client. The emitter never times out; it is dropped when the client disconnects. */
    public SseEmitter subscribe() {
        SseEmitter emitter = new SseEmitter(0L);
        emitters.add(emitter);
        emitter.onCompletion(() -> emitters.remove(emitter));
        emitter.onTimeout(() -> emitters.remove(emitter));
        emitter.onError(e -> emitters.remove(emitter));
        try {
            emitter.send(SseEmitter.event().name("hello").data("connected"));
        } catch (IOException e) {
            emitters.remove(emitter);
        }
        return emitter;
    }

    /** Tell every connected client that data changed. */
    public void publishChange(String method, String path) {
        String data = "{\"method\":\"" + method + "\",\"path\":\"" + path.replace("\"", "") + "\"}";
        send(emitter -> emitter.send(SseEmitter.event().name("change").data(data)));
    }

    public int clientCount() {
        return emitters.size();
    }

    private interface Sender {
        void send(SseEmitter emitter) throws IOException;
    }

    private void send(Sender sender) {
        for (SseEmitter emitter : emitters) {
            try {
                sender.send(emitter);
            } catch (IOException | IllegalStateException e) {
                emitters.remove(emitter);
            }
        }
    }

    /**
     * Close every stream as soon as shutdown begins. Otherwise the web server waits on the open
     * connections and the application takes ~30 seconds to stop.
     */
    @EventListener(ContextClosedEvent.class)
    void closeStreams() {
        emitters.forEach(SseEmitter::complete);
        emitters.clear();
    }

    @PreDestroy
    void shutdown() {
        heartbeat.shutdownNow();
        closeStreams();
    }
}
