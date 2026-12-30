package com.mcschool.flashcard.liveclasses;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Component;

/** Upkeep of browser-made recordings. Does nothing while the feature is off. */
@Component
public class BrowserRecordingJobs {

    private static final Logger log = LoggerFactory.getLogger(BrowserRecordingJobs.class);

    private final BrowserRecordingService service;

    public BrowserRecordingJobs(BrowserRecordingService service) {
        this.service = service;
    }

    @Scheduled(fixedDelayString = "${app.browser-recording.notice-sweep-ms:60000}", initialDelay = 60000)
    public void notices() {
        if (!service.serverEnabled()) return;
        try {
            service.clearSilentNotices();
        } catch (RuntimeException e) {
            log.warn("Recording notices could not be checked; will retry");
        }
    }

    /** Hourly: uploads whose browser never came back are closed with what arrived. */
    @Scheduled(fixedDelayString = "${app.browser-recording.sweep-ms:3600000}", initialDelay = 120000)
    public void sweep() {
        if (!service.serverEnabled()) return;
        try {
            service.finishAbandoned();
        } catch (RuntimeException e) {
            log.warn("Recording upkeep failed; will retry");
        }
    }
}
