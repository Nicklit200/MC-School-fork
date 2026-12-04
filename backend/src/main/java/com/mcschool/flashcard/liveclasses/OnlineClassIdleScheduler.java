package com.mcschool.flashcard.liveclasses;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Releases empty media while retaining the lesson until its teacher explicitly ends it. */
@Component
public class OnlineClassIdleScheduler {
    private static final Logger log = LoggerFactory.getLogger(OnlineClassIdleScheduler.class);
    private final OnlineClassRepository repository;
    private final OnlineClassService service;
    private final OnlineClassProperties properties;
    @org.springframework.beans.factory.annotation.Autowired
    private com.mcschool.flashcard.notebookcamera.NotebookCameraService notebookCameras;
    @org.springframework.beans.factory.annotation.Value("${app.online-classes.immediate-close-enabled:true}")
    private boolean immediateCloseEnabled;

    public OnlineClassIdleScheduler(OnlineClassRepository repository, OnlineClassService service,
                                    OnlineClassProperties properties) {
        this.repository = repository;
        this.service = service;
        this.properties = properties;
    }

    /** Fast path only: the persisted mediaClosePending flag survives restarts
     * and is retried by sweep even if this asynchronous wake-up is lost. */
    @org.springframework.scheduling.annotation.Async
    @org.springframework.transaction.event.TransactionalEventListener
    public void closeAfterEnd(OnlineClassService.EndRequested event) {
        if (!immediateCloseEnabled) return;
        try {
            service.reconcileIdleSession(event.classId());
        } catch (RuntimeException failure) {
            log.warn("Immediate room close failed; will retry: classId={}", event.classId());
        }
        try {
            notebookCameras.closeRevokedForClass(event.classId());
        } catch (RuntimeException failure) {
            log.warn("Immediate camera close failed; will retry: classId={}", event.classId());
        }
    }

    @Scheduled(fixedDelayString = "${app.online-classes.idle-sweep-ms:15000}",
               initialDelayString = "${app.online-classes.idle-sweep-initial-ms:15000}")
    public void sweep() {
        try {
            LinkedHashSet<UUID> ids = new LinkedHashSet<>();
            // Terminal cleanup has priority over potentially slow presence probes.
            repository.findAllByMediaClosePendingTrue().forEach(room -> ids.add(room.getId()));
            if (properties.enabled()) {
                repository.findAllByStatusIn(List.of(OnlineClassStatus.LOBBY_OPEN, OnlineClassStatus.LIVE))
                        .forEach(room -> ids.add(room.getId()));
            }
            for (UUID id : ids) {
                try { service.reconcileIdleSession(id); }
                catch (RuntimeException ex) {
                    // Neither credentials nor upstream response bodies are logged.
                    log.warn("Could not verify room presence; leaving the session unchanged: classId={}", id);
                }
            }
        } catch (RuntimeException ex) {
            log.warn("Could not list rooms for idle cleanup; will retry");
        }
    }
}
