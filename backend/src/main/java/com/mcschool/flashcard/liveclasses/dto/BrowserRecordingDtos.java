package com.mcschool.flashcard.liveclasses.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.UUID;

/** Requests and answers of the browser-made lesson recording. */
public final class BrowserRecordingDtos {

    private BrowserRecordingDtos() {
    }

    /** {@code autoRecord}: on unless the teacher switched it off. */
    public record State(boolean available, boolean autoRecord, int videoKbps, int fps, int minPartBytes) {
        public static State unavailable() {
            return new State(false, false, 0, 0, 0);
        }
    }

    public record Settings(boolean available, boolean autoRecord, int retentionDays,
                           long usedBytes, long limitBytes) {
    }

    public record SettingsRequest(boolean autoRecord) {
    }

    public record StartRequest(@NotBlank String mimeType) {
    }

    public record Started(UUID recordingId, Instant startedAt) {
    }

    public record PartRequest(@Min(1) @Max(10000) int partNumber, @Min(1) @Max(64L * 1024 * 1024) long size) {
    }

    /** The URL is a credential: never log or keep it. */
    public record PartTarget(String url) {
    }

    /** False tells the browser that this recording is no longer the running one. */
    public record Heartbeat(boolean running) {
    }

    public record CompleteRequest(@Min(1) @Max(10000) int partCount, @Min(1) long totalBytes,
                                  @Min(0) @Max(86400) long durationSeconds) {
    }

    public record AccessRequest(@NotNull Boolean sharedWithPupils) {
    }

    public record Links(String playUrl, String saveUrl) {
    }

    public record SharedRecording(UUID id, UUID classId, String title, Instant startedAt, Long durationSeconds) {
    }
}
