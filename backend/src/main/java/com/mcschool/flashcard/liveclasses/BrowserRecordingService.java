package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import com.mcschool.flashcard.liveclasses.provider.ClassArtifactStorage;
import com.mcschool.flashcard.liveclasses.provider.ClassArtifactStorage.StoredPart;
import com.mcschool.flashcard.liveclasses.provider.MediaProviderException;
import com.mcschool.flashcard.product.ProductProperties;
import com.mcschool.flashcard.users.Role;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lesson recordings that the teacher's browser makes and uploads in parts straight to storage.
 *
 * <p>The video never passes through this server: it only signs single parts, and asks the
 * storage itself what arrived before it calls a recording saved. No paid provider recording
 * and no transcoding is ever started from here, also not when the browser fails.
 */
@Service
public class BrowserRecordingService {

    private static final Logger log = LoggerFactory.getLogger(BrowserRecordingService.class);
    /** S3 accepts no smaller part, except for the last one. */
    static final int MIN_PART_BYTES = 5 * 1024 * 1024;
    private static final Duration UPLOAD_URL_TTL = Duration.ofMinutes(15);
    /** Long enough to watch a whole lesson without the link running out. */
    private static final Duration PLAY_URL_TTL = Duration.ofHours(3);
    /** A browser that comes back within this time can still finish its own upload. */
    static final Duration ABANDONED_AFTER = Duration.ofHours(12);
    private static final Pattern MIME = Pattern.compile("video/(mp4|webm)(;codecs=[A-Za-z0-9.,\"_ -]{1,80})?");

    private final OnlineClassRecordingRepository recordings;
    private final OnlineClassParticipantRepository participants;
    private final OnlineClassAccessService accessService;
    private final ClassArtifactStorage storage;
    private final BrowserRecordingProperties properties;
    private final ProductProperties product;
    private final JdbcTemplate db;
    private final Clock clock;

    public BrowserRecordingService(OnlineClassRecordingRepository recordings,
                                   OnlineClassParticipantRepository participants,
                                   OnlineClassAccessService accessService,
                                   ClassArtifactStorage storage,
                                   BrowserRecordingProperties properties,
                                   ProductProperties product,
                                   JdbcTemplate db,
                                   Clock clock) {
        this.recordings = recordings;
        this.participants = participants;
        this.accessService = accessService;
        this.storage = storage;
        this.properties = properties;
        this.product = product;
        this.db = db;
        this.clock = clock;
    }

    public boolean available() {
        return properties.enabled() && product.stundo() && storage.isConfigured();
    }

    // --- Settings and consent --------------------------------------------------

    @Transactional(readOnly = true)
    public Settings settings(AuthenticatedUser caller) {
        accessService.requireActiveUser(caller.id());
        TeacherSettings settings = settingsOf(caller.id());
        return new Settings(available(), settings.autoRecord(), settings.guardianConsent(), settings.retentionDays(),
                usedBytes(caller.id()), settings.limitBytes());
    }

    @Transactional
    public Settings saveSettings(AuthenticatedUser caller, SettingsRequest request) {
        accessService.requireActiveUser(caller.id());
        if (request.autoRecord() && !request.guardianConsentConfirmed()) {
            throw new ConflictException("GUARDIAN_CONSENT_REQUIRED", "Confirm the parents' consent first");
        }
        Timestamp confirmed = request.guardianConsentConfirmed() ? Timestamp.from(now()) : null;
        db.update("""
            INSERT INTO lesson_recording_settings(teacher_id, auto_record, guardian_consent_at) VALUES (?, ?, ?)
            ON CONFLICT (teacher_id) DO UPDATE SET auto_record = EXCLUDED.auto_record, updated_at = now(),
              guardian_consent_at = CASE WHEN EXCLUDED.guardian_consent_at IS NULL THEN NULL
                ELSE COALESCE(lesson_recording_settings.guardian_consent_at, EXCLUDED.guardian_consent_at) END
            """, caller.id(), request.autoRecord(), confirmed);
        return settings(caller);
    }

    /** What the lesson room needs to know, for the teacher and for a pupil. */
    @Transactional(readOnly = true)
    public State state(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = accessService.requireAdmitted(caller, classId);
        if (!available()) return State.unavailable();
        boolean host = accessService.isHost(caller, onlineClass);
        UUID teacherId = onlineClass.getEffectiveInstructor().getId();
        Map<UUID, Boolean> decisions = decisions(teacherId);
        TeacherSettings settings = settingsOf(teacherId);
        return new State(true, settings.guardianConsent(), settings.autoRecord(),
                host ? Consent.GRANTED : consent(decisions.get(caller.id())),
                host ? pupils(classId, decisions) : List.of(),
                properties.videoKbps(), properties.fps(), MIN_PART_BYTES);
    }

    /** The pupil's own answer. It stays valid for this teacher's lessons until the pupil changes it. */
    @Transactional
    public void decide(AuthenticatedUser caller, UUID classId, boolean granted) {
        OnlineClass onlineClass = accessService.requireAdmitted(caller, classId);
        if (caller.role() != Role.STUDENT || !available()) throw notFound();
        db.update("""
            INSERT INTO lesson_recording_consents(teacher_id, student_id, granted, decided_at) VALUES (?, ?, ?, ?)
            ON CONFLICT (teacher_id, student_id) DO UPDATE SET granted = EXCLUDED.granted, decided_at = EXCLUDED.decided_at
            """, onlineClass.getEffectiveInstructor().getId(), caller.id(), granted, Timestamp.from(now()));
    }

    // --- Making a recording ----------------------------------------------------

    @Transactional
    public Started start(AuthenticatedUser caller, UUID classId, String mimeType) {
        OnlineClass onlineClass = accessService.requireHostForUpdate(caller, classId);
        requireAvailable();
        if (onlineClass.getStatus() != OnlineClassStatus.LIVE) {
            throw new ConflictException("Only a live class can be recorded");
        }
        if (!MIME.matcher(mimeType).matches()) throw new IllegalArgumentException("Unsupported video format");
        if (!settingsOf(caller.id()).guardianConsent()) {
            throw new ConflictException("GUARDIAN_CONSENT_REQUIRED", "Confirm the parents' consent first");
        }
        if (pupils(classId, decisions(caller.id())).stream()
                .anyMatch(pupil -> pupil.connected() && pupil.consent() != Consent.GRANTED)) {
            throw new ConflictException("RECORDING_CONSENT_MISSING", "A participant has not agreed to the recording");
        }
        requireRoom(caller.id(), 0);
        // An older one belongs to a page that was reloaded: its upload may still be finished, it just no longer runs.
        recordings.findAllByOnlineClassIdAndStatusIn(classId, List.of(RecordingStatus.ACTIVE)).stream()
                .filter(OnlineClassRecording::isBrowserMade).forEach(OnlineClassRecording::markProcessing);
        String container = mimeType.startsWith("video/mp4") ? "video/mp4" : "video/webm";
        String key = storage.buildObjectKey(classId.toString(), container.endsWith("mp4") ? "lesson.mp4" : "lesson.webm");
        String uploadId;
        try {
            uploadId = storage.startUpload(key, container);
        } catch (MediaProviderException e) {
            throw new ConflictException("RECORDING_STORAGE_FAILED", "The recording could not be started");
        }
        OnlineClassRecording recording = recordings.save(OnlineClassRecording.browser(onlineClass,
                accessService.requireActiveUser(caller.id()), key, uploadId, container, now()));
        onlineClass.setRecordingState(ClassFeatureState.ACTIVE);
        log.info("Browser recording started: classId={} recordingId={}", classId, recording.getId());
        return new Started(recording.getId(), recording.getStartedAt());
    }

    /** A URL for one part. Asked again for every retry, so an expired one never blocks an upload. */
    @Transactional
    public PartTarget part(AuthenticatedUser caller, UUID classId, UUID recordingId, PartRequest request) {
        accessService.requireHost(caller, classId);
        OnlineClassRecording recording = uploading(classId, recordingId);
        requireAvailable();
        try {
            long others = storage.uploadedParts(recording.getStorageObjectKey(), recording.getUploadId()).stream()
                    .filter(part -> part.number() != request.partNumber()).mapToLong(StoredPart::size).sum();
            requireRoom(caller.id(), others + request.size() - recording.getUploadedBytes());
            recording.noteUpload(others + request.size(), now());
            return new PartTarget(storage.signUploadPart(recording.getStorageObjectKey(), recording.getUploadId(),
                    request.partNumber(), request.size(), UPLOAD_URL_TTL));
        } catch (MediaProviderException e) {
            throw new ConflictException("RECORDING_STORAGE_FAILED", "The recording storage does not answer");
        }
    }

    /** Keeps the notice for all participants truthful while the browser records or pauses. */
    @Transactional
    public Heartbeat heartbeat(AuthenticatedUser caller, UUID classId, UUID recordingId, boolean paused) {
        OnlineClass onlineClass = accessService.requireHostForUpdate(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() != RecordingStatus.ACTIVE || !recording.isUploading()) return new Heartbeat(false);
        recording.touch(now());
        onlineClass.setRecordingState(paused ? ClassFeatureState.INACTIVE : ClassFeatureState.ACTIVE);
        return new Heartbeat(true);
    }

    /** The camera is off, the last parts may still be on their way. */
    @Transactional
    public void stop(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        OnlineClass onlineClass = accessService.requireHost(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() != RecordingStatus.ACTIVE) return;
        recording.markProcessing();
        recording.touch(now());
        onlineClass.setRecordingState(ClassFeatureState.INACTIVE);
    }

    /** Saved only when the storage holds exactly what the browser says it sent. Repeating the call is safe. */
    @Transactional
    public void complete(AuthenticatedUser caller, UUID classId, UUID recordingId, CompleteRequest request) {
        OnlineClass onlineClass = accessService.requireHost(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() == RecordingStatus.READY) return;
        if (!recording.isUploading()) throw notFound();
        try {
            List<StoredPart> parts = storage.uploadedParts(recording.getStorageObjectKey(), recording.getUploadId());
            if (parts.isEmpty() && storage.exists(recording.getStorageObjectKey())) {
                // The storage finished an earlier call whose answer got lost.
                ready(recording, request.totalBytes(), request.durationSeconds(), false);
            } else {
                if (contiguous(parts).size() != request.partCount() || parts.size() != request.partCount()
                        || parts.stream().mapToLong(StoredPart::size).sum() != request.totalBytes()) {
                    throw new ConflictException("RECORDING_PARTS_MISSING", "Some parts have not arrived yet");
                }
                storage.completeUpload(recording.getStorageObjectKey(), recording.getUploadId(), parts);
                ready(recording, request.totalBytes(), request.durationSeconds(), false);
            }
        } catch (MediaProviderException e) {
            throw new ConflictException("RECORDING_STORAGE_FAILED", "The recording storage does not answer");
        }
        if (recordings.findAllByOnlineClassIdAndStatusIn(classId, List.of(RecordingStatus.ACTIVE)).isEmpty()) {
            onlineClass.setRecordingState(ClassFeatureState.INACTIVE);
        }
    }

    /** Cancels a running recording or deletes a saved one, including everything in storage. */
    @Transactional
    public void delete(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        OnlineClass onlineClass = accessService.requireHost(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() == RecordingStatus.DELETED) return;
        boolean running = recording.getStatus() == RecordingStatus.ACTIVE;
        try {
            if (recording.getUploadId() != null) {
                storage.abortUpload(recording.getStorageObjectKey(), recording.getUploadId());
            }
            if (recording.getStorageObjectKey() != null) storage.delete(recording.getStorageObjectKey());
        } catch (RuntimeException e) {
            throw new ConflictException("RECORDING_STORAGE_FAILED", "The recording could not be deleted; please try again");
        }
        recording.closeUpload(recording.isIncomplete());
        recording.markDeleted(now());
        if (running) onlineClass.setRecordingState(ClassFeatureState.INACTIVE);
    }

    // --- Watching ----------------------------------------------------------------

    @Transactional
    public void share(AuthenticatedUser caller, UUID classId, UUID recordingId, boolean shared) {
        accessService.requireHost(caller, classId);
        require(classId, recordingId).shareWithPupils(shared);
    }

    /** Fresh links for the teacher, or for a pupil of this lesson when the teacher allowed it. */
    @Transactional(readOnly = true)
    public Links links(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        OnlineClass onlineClass = accessService.requireAdmitted(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        boolean owner = caller.role() == Role.TEACHER && accessService.isHost(caller, onlineClass);
        if (!recording.isPlayable() || !owner && !recording.isSharedWithPupils()) throw notFound();
        String extension = "video/mp4".equals(recording.getMimeType()) ? ".mp4" : ".webm";
        String name = "lesson-" + recording.getRequestedAt().atZone(java.time.ZoneId.of("Europe/Berlin")).toLocalDate() + extension;
        String play = storage.createSignedDownloadUrl(recording.getStorageObjectKey(), PLAY_URL_TTL)
                .orElseThrow(() -> new ConflictException("RECORDING_STORAGE_FAILED", "The recording cannot be opened now"));
        return new Links(play, owner ? storage.createSignedSaveUrl(recording.getStorageObjectKey(), name, PLAY_URL_TTL)
                .orElse(null) : null);
    }

    /** Only what the teacher has opened, and only from lessons this pupil was let into. */
    @Transactional(readOnly = true)
    public List<SharedRecording> shared(AuthenticatedUser caller) {
        accessService.requireActiveUser(caller.id());
        if (!available()) return List.of();
        return db.query("""
            SELECT r.id, r.class_id, c.title, r.started_at, r.duration_seconds
            FROM online_class_recordings r
            JOIN online_classes c ON c.id = r.class_id
            JOIN online_class_participants p ON p.class_id = c.id AND p.user_id = ? AND p.admission_state = 'ADMITTED'
            WHERE r.source = 'BROWSER' AND r.status = 'READY' AND r.shared_with_pupils AND r.deleted_at IS NULL
            ORDER BY r.started_at DESC LIMIT 100
            """, (row, index) -> new SharedRecording(row.getObject("id", UUID.class), row.getObject("class_id", UUID.class),
                row.getString("title"), row.getTimestamp("started_at").toInstant(), row.getObject("duration_seconds", Long.class)),
                caller.id());
    }

    // --- Uploads whose browser never came back -------------------------------------

    /** Keeps what arrived: the parts from the first one up to the first gap are a playable video. */
    @Transactional
    public int finishAbandoned() {
        if (!storage.isConfigured()) return 0;
        int done = 0;
        for (OnlineClassRecording recording : recordings.findTop50ByUploadIdIsNotNullAndLastActivityAtBefore(
                now().minus(ABANDONED_AFTER))) {
            try {
                List<StoredPart> parts = contiguous(storage.uploadedParts(recording.getStorageObjectKey(), recording.getUploadId()));
                if (parts.isEmpty()) {
                    storage.abortUpload(recording.getStorageObjectKey(), recording.getUploadId());
                    recording.closeUpload(true);
                    recording.markFailed("The browser closed before anything was uploaded", now());
                } else {
                    storage.completeUpload(recording.getStorageObjectKey(), recording.getUploadId(), parts);
                    ready(recording, parts.stream().mapToLong(StoredPart::size).sum(), null, true);
                }
                done++;
            } catch (RuntimeException e) {
                // Left as it is: the next run tries again.
                log.warn("An abandoned recording could not be finished yet: recordingId={}", recording.getId());
            }
        }
        return done;
    }

    /**
     * The browser reports every 15 seconds. Without a sign for two minutes nothing is being
     * recorded any more, so the notice for the participants goes away.
     */
    @Transactional
    public void clearSilentNotices() {
        db.update("""
            UPDATE online_classes c SET recording_state = 'INACTIVE', version = version + 1
            WHERE c.recording_state = 'ACTIVE'
              AND EXISTS (SELECT 1 FROM online_class_recordings r WHERE r.class_id = c.id AND r.source = 'BROWSER')
              AND NOT EXISTS (SELECT 1 FROM online_class_recordings r WHERE r.class_id = c.id AND r.status = 'ACTIVE'
                AND (r.source <> 'BROWSER' OR r.last_activity_at > ?))
            """, Timestamp.from(now().minusSeconds(120)));
    }

    // --- Helpers -------------------------------------------------------------------

    private void ready(OnlineClassRecording recording, long bytes, Long durationSeconds, boolean incomplete) {
        Instant deleteAfter = now().plus(Duration.ofDays(settingsOf(recording.getRequestedBy().getId()).retentionDays()));
        recording.noteUpload(0, now());
        recording.closeUpload(incomplete);
        recording.markReady(recording.getStorageObjectKey(), recording.getMimeType(), bytes, durationSeconds, now(), deleteAfter);
        log.info("Browser recording saved: recordingId={} bytes={} incomplete={}", recording.getId(), bytes, incomplete);
    }

    /** Parts 1, 2, 3 ... up to the first one that is missing. */
    static List<StoredPart> contiguous(List<StoredPart> parts) {
        int count = 0;
        while (count < parts.size() && parts.get(count).number() == count + 1) count++;
        return parts.subList(0, count);
    }

    private List<PupilConsent> pupils(UUID classId, Map<UUID, Boolean> decisions) {
        return participants.findAllByOnlineClassIdOrderByCreatedAtAsc(classId).stream()
                .filter(participant -> !participant.isHost() && participant.isAdmitted())
                .map(participant -> new PupilConsent(participant.getUser().getId(), participant.getUser().getFullName(),
                        consent(decisions.get(participant.getUser().getId())), participant.isConnected()))
                .toList();
    }

    private Map<UUID, Boolean> decisions(UUID teacherId) {
        Map<UUID, Boolean> result = new HashMap<>();
        db.query("SELECT student_id, granted FROM lesson_recording_consents WHERE teacher_id = ?",
                row -> { result.put(row.getObject("student_id", UUID.class), row.getBoolean("granted")); }, teacherId);
        return result;
    }

    private static Consent consent(Boolean granted) {
        return granted == null ? Consent.UNKNOWN : granted ? Consent.GRANTED : Consent.DENIED;
    }

    private record TeacherSettings(boolean autoRecord, boolean guardianConsent, int retentionDays, long limitBytes) {
    }

    private TeacherSettings settingsOf(UUID teacherId) {
        return db.query("""
                SELECT auto_record, guardian_consent_at IS NOT NULL AS confirmed, retention_days, quota_bytes
                FROM lesson_recording_settings WHERE teacher_id = ?""", (row, index) -> {
                    Integer days = row.getObject("retention_days", Integer.class);
                    Long quota = row.getObject("quota_bytes", Long.class);
                    return new TeacherSettings(row.getBoolean("auto_record") && row.getBoolean("confirmed"), row.getBoolean("confirmed"),
                            days == null ? properties.retentionDays() : days, quota == null ? properties.teacherLimitBytes() : quota);
                }, teacherId).stream().findFirst()
                .orElseGet(() -> new TeacherSettings(false, false, properties.retentionDays(), properties.teacherLimitBytes()));
    }

    /** Saved videos plus the parts of open uploads. {@code teacherId} null counts the whole platform. */
    private long usedBytes(UUID teacherId) {
        recordings.flush();
        Long used = db.queryForObject("""
                SELECT COALESCE(SUM(CASE WHEN upload_id IS NOT NULL THEN uploaded_bytes ELSE byte_size END), 0)
                FROM online_class_recordings
                WHERE source = 'BROWSER' AND deleted_at IS NULL AND (CAST(? AS uuid) IS NULL OR requested_by = CAST(? AS uuid))""",
                Long.class, teacherId, teacherId);
        return used == null ? 0 : used;
    }

    private void requireRoom(UUID teacherId, long more) {
        if (usedBytes(teacherId) + more >= settingsOf(teacherId).limitBytes()) {
            throw new ConflictException("RECORDING_TEACHER_LIMIT", "The storage limit for recordings is reached");
        }
        if (usedBytes(null) + more >= properties.platformLimitBytes()) {
            throw new ConflictException("RECORDING_PLATFORM_LIMIT", "The recording storage is full");
        }
    }

    private OnlineClassRecording uploading(UUID classId, UUID recordingId) {
        OnlineClassRecording recording = require(classId, recordingId);
        if (!recording.isUploading()) throw notFound();
        return recording;
    }

    private OnlineClassRecording require(UUID classId, UUID recordingId) {
        return recordings.findByIdAndOnlineClassId(recordingId, classId)
                .filter(OnlineClassRecording::isBrowserMade).orElseThrow(BrowserRecordingService::notFound);
    }

    private void requireAvailable() {
        if (!available()) throw new ConflictException("RECORDING_UNAVAILABLE", "Recording is not available on this server");
    }

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Recording not found");
    }

    private Instant now() {
        return clock.instant();
    }
}
