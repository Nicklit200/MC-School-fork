package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.liveclasses.provider.ClassArtifactStorage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Upkeep of browser-made recordings. Does nothing while the feature is off. */
@Component
public class BrowserRecordingJobs {

    private static final Logger log = LoggerFactory.getLogger(BrowserRecordingJobs.class);

    private final BrowserRecordingService service;
    private final ClassRetentionService retention;
    private final ClassArtifactStorage storage;
    private final BrowserRecordingProperties properties;

    public BrowserRecordingJobs(BrowserRecordingService service, ClassRetentionService retention,
                                ClassArtifactStorage storage, BrowserRecordingProperties properties) {
        this.service = service;
        this.retention = retention;
        this.storage = storage;
        this.properties = properties;
    }

    /** The browser talks to the bucket directly, which the bucket has to allow for this site. */
    @EventListener(ApplicationReadyEvent.class)
    public void allowThisSite() {
        if (!service.available()) return;
        if (properties.allowedOrigins().isEmpty()) {
            log.warn("Browser recording: no allowed origins are set, uploads need a CORS rule on the bucket");
            return;
        }
        try {
            storage.allowBrowserOrigins(properties.allowedOrigins());
        } catch (RuntimeException e) {
            log.warn("Browser recording: the bucket's CORS rule could not be set automatically");
        }
    }

    @Scheduled(fixedDelayString = "${app.browser-recording.notice-sweep-ms:60000}", initialDelay = 60000)
    public void notices() {
        if (!service.available()) return;
        try {
            service.clearSilentNotices();
        } catch (RuntimeException e) {
            log.warn("Recording notices could not be checked; will retry");
        }
    }

    /** Hourly, so an expired video does not take up paid space until the nightly run. */
    @Scheduled(fixedDelayString = "${app.browser-recording.sweep-ms:3600000}", initialDelay = 120000)
    public void sweep() {
        if (!service.available()) return;
        try {
            service.finishAbandoned();
            retention.sweepRecordings();
        } catch (RuntimeException e) {
            log.warn("Recording upkeep failed; will retry");
        }
    }
}
