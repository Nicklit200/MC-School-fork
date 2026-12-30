package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.RecordingDriveApi.DriveException;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Duration;
import java.time.Instant;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Lesson recordings that the teacher's browser makes and sends straight to Google Drive.
 *
 * <p>The video never passes through this server and only metadata is kept here. The browser gets
 * the address of one upload session and nothing else; before a recording is called saved, Google
 * is asked what it holds. Nothing is recorded unless the server's gate, the school's switch, the
 * teacher's permission, a connected Drive and the consent of everyone in the lesson come together.
 * No paid provider recording and no transcoding is ever started from here.
 */
@Service
public class BrowserRecordingService {

    private static final Logger log = LoggerFactory.getLogger(BrowserRecordingService.class);
    /** Google takes pieces in multiples of 256 KiB; this is about a minute of a lesson. */
    static final int CHUNK_BYTES = 8 * 1024 * 1024;
    /** A browser that comes back within this time can still finish its own upload. */
    static final Duration ABANDONED_AFTER = Duration.ofHours(12);
    private static final Pattern MIME = Pattern.compile("video/(mp4|webm)(;codecs=[A-Za-z0-9.,\"_ -]{1,80})?");

    private final OnlineClassRecordingRepository recordings;
    private final OnlineClassParticipantRepository participants;
    private final OnlineClassAccessService accessService;
    private final RecordingDriveService drives;
    private final BrowserRecordingProperties properties;
    private final JdbcTemplate db;
    private final Clock clock;

    public BrowserRecordingService(OnlineClassRecordingRepository recordings,
                                   OnlineClassParticipantRepository participants,
                                   OnlineClassAccessService accessService,
                                   RecordingDriveService drives,
                                   BrowserRecordingProperties properties,
                                   JdbcTemplate db,
                                   Clock clock) {
        this.recordings = recordings;
        this.participants = participants;
        this.accessService = accessService;
        this.drives = drives;
        this.properties = properties;
        this.db = db;
        this.clock = clock;
    }

    /** The server's own gate. Without it nothing below does anything. */
    public boolean serverEnabled() {
        return properties.enabled();
    }

    /** The school's general switch; with own Drives every teacher decides alone. */
    public boolean switchedOn() {
        return drives.ownDrives() || Boolean.TRUE.equals(
                db.queryForObject("SELECT enabled FROM lesson_recording_policy", Boolean.class));
    }

    private boolean availableFor(UUID teacherId) {
        return properties.enabled() && switchedOn() && settingsOf(teacherId).allowed() && drives.ownerFor(teacherId).isPresent();
    }

    // --- Settings and permissions --------------------------------------------------

    @Transactional(readOnly = true)
    public Settings settings(AuthenticatedUser caller) {
        accessService.requireActiveUser(caller.id());
        TeacherSettings own = settingsOf(caller.id());
        boolean on = switchedOn();
        if (!properties.enabled()) {
            return new Settings(false, drives.ownDrives(), on, own.allowed(), false, own.autoRecord(),
                    new Drive(false, false, null, null, null, false), List.of());
        }
        Drive drive = drives.describe(caller.id(), drives.ownDrives());
        return new Settings(true, drives.ownDrives(), on, own.allowed(), on && own.allowed() && drive.connected(),
                own.autoRecord(), drive, pupilsOf(caller.id()));
    }

    @Transactional
    public Settings saveSettings(AuthenticatedUser caller, SettingsRequest request) {
        accessService.requireActiveUser(caller.id());
        // On the school site an administrator allows a teacher, not the teacher.
        Boolean allowed = drives.ownDrives() ? request.allowed() : null;
        db.update("""
            INSERT INTO lesson_recording_settings(teacher_id, auto_record, allowed)
            VALUES (?, COALESCE(CAST(? AS boolean), TRUE), COALESCE(CAST(? AS boolean), FALSE))
            ON CONFLICT (teacher_id) DO UPDATE SET
              auto_record = COALESCE(CAST(? AS boolean), lesson_recording_settings.auto_record),
              allowed = COALESCE(CAST(? AS boolean), lesson_recording_settings.allowed), updated_at = now()
            """, caller.id(), request.autoRecord(), allowed, request.autoRecord(), allowed);
        return settings(caller);
    }

    /** The teacher notes that a pupil of theirs (and the parents) agreed to being recorded, or takes it back. */
    @Transactional
    public void setPupil(AuthenticatedUser caller, UUID studentId, boolean allowed) {
        accessService.requireActiveUser(caller.id());
        Integer own = db.queryForObject("SELECT count(*) FROM users WHERE id = ? AND teacher_id = ? AND role = 'STUDENT'",
                Integer.class, studentId, caller.id());
        if (own == null || own == 0) throw new ResourceNotFoundException("Pupil not found");
        if (allowed) {
            db.update("INSERT INTO lesson_recording_pupils(teacher_id, student_id) VALUES (?, ?) ON CONFLICT DO NOTHING", caller.id(), studentId);
        } else {
            db.update("DELETE FROM lesson_recording_pupils WHERE teacher_id = ? AND student_id = ?", caller.id(), studentId);
        }
    }

    /** Only where teachers use a Drive of their own. */
    @Transactional
    public ConnectLink connectDrive(AuthenticatedUser caller) {
        accessService.requireActiveUser(caller.id());
        if (!drives.ownDrives() || !properties.enabled()) throw notFound();
        return new ConnectLink(drives.beginConnection(caller.id(), false));
    }

    @Transactional
    public void disconnectDrive(AuthenticatedUser caller) {
        accessService.requireActiveUser(caller.id());
        if (!drives.ownDrives()) throw notFound();
        drives.disconnect(caller.id());
    }

    /** What the lesson room needs to know, for the teacher and for a pupil. */
    @Transactional(readOnly = true)
    public State state(AuthenticatedUser caller, UUID classId) {
        OnlineClass onlineClass = accessService.requireAdmitted(caller, classId);
        UUID teacherId = onlineClass.getEffectiveInstructor().getId();
        if (!availableFor(teacherId)) return State.unavailable();
        boolean host = caller.role() == Role.TEACHER && accessService.isHost(caller, onlineClass);
        return new State(true, settingsOf(teacherId).autoRecord(),
                host ? people(classId, teacherId).stream().map(Person::pupil).toList() : List.of(),
                properties.videoKbps(), properties.fps(), CHUNK_BYTES);
    }

    // --- Making a recording ----------------------------------------------------

    @Transactional
    public Started start(AuthenticatedUser caller, UUID classId, String mimeType, String origin) {
        OnlineClass onlineClass = accessService.requireHostForUpdate(caller, classId);
        User instructor = onlineClass.getEffectiveInstructor();
        if (!availableFor(instructor.getId())) {
            throw new ConflictException("RECORDING_UNAVAILABLE", "Recording is not allowed for this lesson");
        }
        if (onlineClass.getStatus() != OnlineClassStatus.LIVE) {
            throw new ConflictException("Only a live class can be recorded");
        }
        if (!MIME.matcher(mimeType).matches()) throw new IllegalArgumentException("Unsupported video format");
        if (people(classId, instructor.getId()).stream().anyMatch(person -> person.connected() && !person.pupil().allowed())) {
            throw new ConflictException("RECORDING_CONSENT_MISSING", "Somebody in the lesson has not agreed to being recorded");
        }
        // An older one belongs to a page that was reloaded: its upload may still be finished, it just no longer runs.
        recordings.findAllByOnlineClassIdAndStatusIn(classId, List.of(RecordingStatus.ACTIVE)).stream()
                .filter(OnlineClassRecording::isBrowserMade).forEach(OnlineClassRecording::markProcessing);
        String container = mimeType.startsWith("video/mp4") ? "video/mp4" : "video/webm";
        RecordingDriveService.Upload upload = drives.openUpload(instructor.getId(), instructor.getFullName(),
                onlineClass.getTitle(), container, origin, now());
        OnlineClassRecording recording = recordings.save(OnlineClassRecording.browser(onlineClass,
                accessService.requireActiveUser(caller.id()), upload.ownerId(), upload.fileId(), upload.session(), container, now()));
        onlineClass.setRecordingState(ClassFeatureState.ACTIVE);
        log.info("Browser recording started: classId={} recordingId={}", classId, recording.getId());
        return new Started(recording.getId(), recording.getStartedAt());
    }

    /** Where to send the video and from which byte: asked at the start and again after every failure. */
    @Transactional
    public Target target(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        accessService.requireHost(caller, classId);
        OnlineClassRecording recording = uploading(classId, recordingId);
        try {
            long held = drives.uploadedBytes(recording.getUploadId());
            if (held != RecordingDriveApi.FINISHED) recording.noteUpload(held, now());
            return new Target(recording.getUploadId(), held);
        } catch (DriveException e) {
            // The session is gone for good: nothing more can be sent to it.
            if (e.kind() == DriveException.Kind.NOT_FOUND) throw notFound();
            throw RecordingDriveService.refused(e);
        }
    }

    /** Keeps the notice for all participants truthful while the browser records. */
    @Transactional
    public Heartbeat heartbeat(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        OnlineClass onlineClass = accessService.requireHostForUpdate(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() != RecordingStatus.ACTIVE || !recording.isUploading()) return new Heartbeat(false);
        recording.touch(now());
        onlineClass.setRecordingState(ClassFeatureState.ACTIVE);
        return new Heartbeat(true);
    }

    /** The camera is off, the last pieces may still be on their way. */
    @Transactional
    public void stop(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        OnlineClass onlineClass = accessService.requireHost(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() != RecordingStatus.ACTIVE) return;
        recording.markProcessing();
        recording.touch(now());
        onlineClass.setRecordingState(ClassFeatureState.INACTIVE);
    }

    /** Saved only when Google holds exactly what the browser says it sent. Repeating the call is safe. */
    @Transactional
    public void complete(AuthenticatedUser caller, UUID classId, UUID recordingId, CompleteRequest request) {
        OnlineClass onlineClass = accessService.requireHost(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() == RecordingStatus.READY) return;
        if (!recording.isUploading()) throw notFound();
        try {
            long held = drives.uploadedBytes(recording.getUploadId());
            if (held != RecordingDriveApi.FINISHED
                    && (held != request.totalBytes() || !drives.finishUpload(recording.getUploadId(), held))) {
                throw new ConflictException("RECORDING_PARTS_MISSING", "Some of the video has not arrived yet");
            }
            ready(recording, request.totalBytes(), request.durationSeconds(), false);
        } catch (DriveException e) {
            if (e.kind() != DriveException.Kind.NOT_FOUND) throw RecordingDriveService.refused(e);
            recording.closeUpload(true);
            recording.markFailed("The upload to Google Drive expired", now());
        }
        if (recordings.findAllByOnlineClassIdAndStatusIn(classId, List.of(RecordingStatus.ACTIVE)).isEmpty()) {
            onlineClass.setRecordingState(ClassFeatureState.INACTIVE);
        }
    }

    /**
     * Cancels a running recording, or deletes a saved one together with its file. A saved recording
     * in the school's Drive is deleted by an administrator.
     */
    @Transactional
    public void delete(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        accessService.requireHost(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() == RecordingStatus.READY && !caller.id().equals(recording.getDriveOwnerId())) {
            throw new ConflictException("RECORDING_ADMIN_ONLY", "Saved recordings are deleted by an administrator");
        }
        remove(recording);
    }

    /** For an administrator of the school: any browser-made recording. */
    @Transactional
    public void deleteAsAdministrator(UUID recordingId) {
        remove(recordings.findById(recordingId).filter(OnlineClassRecording::isBrowserMade).orElseThrow(BrowserRecordingService::notFound));
    }

    private void remove(OnlineClassRecording recording) {
        if (recording.getStatus() == RecordingStatus.DELETED) return;
        boolean running = recording.getStatus() == RecordingStatus.ACTIVE;
        try {
            if (recording.getUploadId() != null) drives.cancelUpload(recording.getUploadId());
            // A file exists only once an upload was finished. Without a connection it stays with the owner of the Drive.
            else if (recording.getDriveFileId() != null) drives.deleteFile(recording.getDriveOwnerId(), recording.getDriveFileId());
        } catch (DriveException e) {
            throw new ConflictException("RECORDING_STORAGE_FAILED", "The recording could not be deleted; please try again");
        }
        recording.closeUpload(recording.isIncomplete());
        recording.markDeleted(now());
        if (running) recording.getOnlineClass().setRecordingState(ClassFeatureState.INACTIVE);
    }

    /** The pages of Google Drive for a saved video, for the teacher whose own Drive holds it. */
    @Transactional(readOnly = true)
    public Links links(AuthenticatedUser caller, UUID classId, UUID recordingId) {
        accessService.requireHost(caller, classId);
        OnlineClassRecording recording = require(classId, recordingId);
        if (recording.getStatus() != RecordingStatus.READY || recording.getDriveFileId() == null
                || !caller.id().equals(recording.getDriveOwnerId())) {
            throw notFound();
        }
        return linksOf(recording.getDriveFileId());
    }

    static Links linksOf(String fileId) {
        return new Links("https://drive.google.com/file/d/" + fileId + "/view",
                "https://drive.google.com/uc?export=download&id=" + fileId);
    }

    // --- Uploads whose browser never came back -------------------------------------

    /** Keeps what arrived: a video that simply ends earlier. Needs no token, only the session. */
    @Transactional
    public int finishAbandoned() {
        int done = 0;
        for (OnlineClassRecording recording : recordings.findTop50ByUploadIdIsNotNullAndLastActivityAtBefore(
                now().minus(ABANDONED_AFTER))) {
            try {
                long held = drives.uploadedBytes(recording.getUploadId());
                if (held == RecordingDriveApi.FINISHED) {
                    ready(recording, recording.getUploadedBytes(), null, false);
                } else if (held == 0) {
                    drives.cancelUpload(recording.getUploadId());
                    recording.closeUpload(true);
                    recording.markFailed("The browser closed before anything was uploaded", now());
                } else if (drives.finishUpload(recording.getUploadId(), held)) {
                    ready(recording, held, null, true);
                }
                done++;
            } catch (DriveException e) {
                if (e.kind() == DriveException.Kind.NOT_FOUND) {
                    recording.closeUpload(true);
                    recording.markFailed("The upload to Google Drive expired", now());
                    done++;
                } else {
                    // Left as it is: the next run tries again.
                    log.warn("An abandoned recording could not be finished yet: recordingId={}", recording.getId());
                }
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

    /** The owner of the Drive decides how long a video stays: nothing is deleted by a timer. */
    private void ready(OnlineClassRecording recording, long bytes, Long durationSeconds, boolean incomplete) {
        recording.noteUpload(0, now());
        recording.closeUpload(incomplete);
        recording.markReady(null, recording.getMimeType(), bytes, durationSeconds, now(), null);
        log.info("Browser recording saved: recordingId={} bytes={} incomplete={}", recording.getId(), bytes, incomplete);
    }

    private record TeacherSettings(boolean autoRecord, boolean allowed) {
    }

    private TeacherSettings settingsOf(UUID teacherId) {
        return db.query("SELECT auto_record, allowed FROM lesson_recording_settings WHERE teacher_id = ?",
                (row, index) -> new TeacherSettings(row.getBoolean("auto_record"), row.getBoolean("allowed")), teacherId)
                .stream().findFirst().orElseGet(() -> new TeacherSettings(true, false));
    }

    private List<Pupil> pupilsOf(UUID teacherId) {
        return db.query("""
            SELECT u.id, u.full_name, p.student_id IS NOT NULL AS allowed
            FROM users u LEFT JOIN lesson_recording_pupils p ON p.student_id = u.id AND p.teacher_id = u.teacher_id
            WHERE u.teacher_id = ? AND u.role = 'STUDENT' AND NOT u.archived ORDER BY u.full_name
            """, (row, index) -> new Pupil(row.getObject("id", UUID.class), row.getString("full_name"), row.getBoolean("allowed")), teacherId);
    }

    private record Person(Pupil pupil, boolean connected) {
    }

    /** Everyone let into the lesson besides its teacher. Staff need no consent noted here; pupils do. */
    private List<Person> people(UUID classId, UUID teacherId) {
        Set<UUID> agreed = new HashSet<>(db.queryForList(
                "SELECT student_id FROM lesson_recording_pupils WHERE teacher_id = ?", UUID.class, teacherId));
        return participants.findAllByOnlineClassIdOrderByCreatedAtAsc(classId).stream()
                .filter(OnlineClassParticipant::isAdmitted)
                .filter(participant -> !participant.getUser().getId().equals(teacherId))
                .map(participant -> {
                    User user = participant.getUser();
                    boolean allowed = user.getRole() != Role.STUDENT || agreed.contains(user.getId());
                    return new Person(new Pupil(user.getId(), user.getFullName(), allowed), participant.isConnected());
                }).toList();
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

    private static ResourceNotFoundException notFound() {
        return new ResourceNotFoundException("Recording not found");
    }

    private Instant now() {
        return clock.instant();
    }
}
