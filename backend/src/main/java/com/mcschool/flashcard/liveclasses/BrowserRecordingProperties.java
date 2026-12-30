package com.mcschool.flashcard.liveclasses;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Lesson recordings made in the teacher's browser and stored in Google Drive. {@code enabled} is the
 * server's own gate and off by default; the school's switch and the permissions come on top of it.
 */
@ConfigurationProperties(prefix = "app.browser-recording")
public record BrowserRecordingProperties(
        boolean enabled,
        /** New recordings stop when the Drive has less free room than this. */
        long minFreeMb,
        int videoKbps,
        int fps,
        /** Further site origins whose browsers upload, besides the frontend's own address. */
        List<String> allowedOrigins,
        /** Google's API address; only tests point it elsewhere. */
        String googleApiBase,
        String googleTokenUrl
) {
    public BrowserRecordingProperties {
        minFreeMb = minFreeMb <= 0 ? 1024 : minFreeMb;
        videoKbps = videoKbps <= 0 ? 900 : Math.max(200, Math.min(videoKbps, 4000));
        fps = fps <= 0 ? 12 : Math.max(5, Math.min(fps, 15));
        allowedOrigins = allowedOrigins == null ? List.of()
                : allowedOrigins.stream().map(String::trim).filter(origin -> !origin.isEmpty()).toList();
        googleApiBase = googleApiBase == null || googleApiBase.isBlank() ? "https://www.googleapis.com" : googleApiBase.strip();
        googleTokenUrl = googleTokenUrl == null || googleTokenUrl.isBlank() ? "https://oauth2.googleapis.com/token" : googleTokenUrl.strip();
    }

    public long minFreeBytes() {
        return minFreeMb * 1024 * 1024;
    }
}
