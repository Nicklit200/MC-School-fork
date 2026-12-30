package com.mcschool.flashcard.liveclasses.dto;

import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

/** Requests and answers of the browser-made lesson recording. */
public final class BrowserRecordingDtos {

    private BrowserRecordingDtos() {
    }

    /** A pupil and whether the teacher holds their consent to being recorded. */
    public record Pupil(UUID studentId, String name, boolean allowed) {
    }

    /**
     * What the lesson room needs. {@code pupils} is filled for the teacher only: everyone let into this
     * lesson. Somebody in the room who is not allowed keeps the recording from running.
     */
    public record State(boolean available, boolean autoRecord, List<Pupil> pupils, int videoKbps, int fps, int chunkBytes) {
        public static State unavailable() {
            return new State(false, false, List.of(), 0, 0, 0);
        }
    }

    /** {@code account}, {@code usedBytes} and {@code limitBytes} are only told to the owner of the Drive. */
    public record Drive(boolean configured, boolean connected, String account, Long usedBytes, Long limitBytes, boolean full) {
    }

    /**
     * {@code serverEnabled}: the server's gate. {@code ownDrive}: the teacher connects a Drive of their own.
     * {@code switchedOn}: the school's general switch (always true with own Drives). {@code allowed}: this
     * teacher may record. {@code available}: all of it together with a connected Drive.
     */
    public record Settings(boolean serverEnabled, boolean ownDrive, boolean switchedOn, boolean allowed, boolean available,
                           boolean autoRecord, Drive drive, List<Pupil> pupils) {
    }

    /** {@code allowed} is honoured only where the teacher decides it, with a Drive of their own. */
    public record SettingsRequest(Boolean autoRecord, Boolean allowed) {
    }

    public record PermissionRequest(@NotNull Boolean allowed) {
    }

    public record ConnectLink(String url) {
    }

    public record StartRequest(@NotBlank String mimeType) {
    }

    public record Started(UUID recordingId, Instant startedAt) {
    }

    /** Where the browser sends the video, and how much of it Google holds. The address is a credential: never log or keep it. */
    public record Target(String url, long uploadedBytes) {
    }

    /** False tells the browser that this recording is no longer the running one. */
    public record Heartbeat(boolean running) {
    }

    public record CompleteRequest(@Min(1) long totalBytes, @Min(0) @Max(86400) long durationSeconds) {
    }

    /** Pages of Google Drive; they open only for the signed-in owner of the Drive. */
    public record Links(String viewUrl, String downloadUrl) {
    }

    public record AdminTeacher(UUID teacherId, String name, boolean allowed) {
    }

    public record AdminRecording(UUID id, UUID classId, String lessonTitle, UUID teacherId, String teacherName, String status,
                                 Instant startedAt, Long durationSeconds, Long byteSize, boolean incomplete, Links links) {
    }

    public record AdminOverview(boolean serverEnabled, boolean enabled, Drive drive, List<AdminTeacher> teachers,
                                List<AdminRecording> recordings) {
    }
}
