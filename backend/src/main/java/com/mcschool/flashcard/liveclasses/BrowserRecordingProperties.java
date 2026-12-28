package com.mcschool.flashcard.liveclasses;

import java.util.List;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Lesson recordings made in the teacher's browser. Off by default, and even when switched on it
 * only works on the service for independent teachers, never on the school site.
 */
@ConfigurationProperties(prefix = "app.browser-recording")
public record BrowserRecordingProperties(
        boolean enabled,
        int retentionDays,
        long teacherLimitMb,
        long platformLimitMb,
        int videoKbps,
        int fps,
        /** Site origins that upload to and play from the bucket, for its CORS rule. */
        List<String> allowedOrigins
) {
    public BrowserRecordingProperties {
        retentionDays = retentionDays <= 0 ? 7 : Math.min(retentionDays, 365);
        teacherLimitMb = teacherLimitMb <= 0 ? 10_240 : teacherLimitMb;
        platformLimitMb = platformLimitMb <= 0 ? 102_400 : platformLimitMb;
        videoKbps = videoKbps <= 0 ? 900 : Math.max(200, Math.min(videoKbps, 4000));
        fps = fps <= 0 ? 12 : Math.max(5, Math.min(fps, 15));
        allowedOrigins = allowedOrigins == null ? List.of()
                : allowedOrigins.stream().map(String::trim).filter(origin -> !origin.isEmpty()).toList();
    }

    public long teacherLimitBytes() { return teacherLimitMb * 1024 * 1024; }

    public long platformLimitBytes() { return platformLimitMb * 1024 * 1024; }
}
