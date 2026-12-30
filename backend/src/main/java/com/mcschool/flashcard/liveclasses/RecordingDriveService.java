package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.common.ConflictException;
import com.mcschool.flashcard.liveclasses.RecordingDriveApi.DriveException;
import com.mcschool.flashcard.liveclasses.RecordingDriveApi.Quota;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.Drive;
import com.mcschool.flashcard.product.ProductProperties;
import java.net.URI;
import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * The Google Drives that lesson recordings go to. On the school site there is one, connected by an
 * administrator, and teachers never see its token. In the service for independent teachers every
 * teacher connects their own, so their videos use their own space.
 */
@Component
public class RecordingDriveService {

    private static final Logger log = LoggerFactory.getLogger(RecordingDriveService.class);
    /** Told apart from the calendar connection, which shares the address Google sends people back to. */
    public static final String STATE_PREFIX = "rec:";
    private static final ZoneId SCHOOL_ZONE = ZoneId.of("Europe/Berlin");
    private static final long QUOTA_FRESH_MS = 60_000;

    public record Upload(UUID ownerId, String fileId, String session) {
    }

    private record Connection(UUID userId, String refreshToken, String email) {
    }

    private record Measured(Quota quota, long at) {
    }

    private final RecordingDriveApi api;
    private final JdbcTemplate db;
    private final ProductProperties product;
    private final BrowserRecordingProperties properties;
    private final Clock clock;
    private final String frontend;
    private final Map<UUID, Measured> quotas = new ConcurrentHashMap<>();

    public RecordingDriveService(RecordingDriveApi api, JdbcTemplate db, ProductProperties product,
                                 BrowserRecordingProperties properties, Clock clock,
                                 @Value("${app.frontend.base-url}") String frontend) {
        this.api = api;
        this.db = db;
        this.product = product;
        this.properties = properties;
        this.clock = clock;
        this.frontend = frontend.replaceAll("/+$", "");
    }

    /** True where every teacher uses their own Drive. */
    public boolean ownDrives() {
        return product.stundo();
    }

    /** The account whose Drive takes this teacher's recordings, when it is connected. */
    public Optional<UUID> ownerFor(UUID teacherId) {
        return connectionFor(teacherId).map(Connection::userId);
    }

    private Optional<Connection> connectionFor(UUID teacherId) {
        return (ownDrives()
                ? db.query("SELECT user_id, refresh_token, account_email FROM lesson_recording_drives WHERE user_id = ? AND NOT school AND refresh_token IS NOT NULL",
                        RecordingDriveService::connection, teacherId)
                : db.query("SELECT user_id, refresh_token, account_email FROM lesson_recording_drives WHERE school AND refresh_token IS NOT NULL",
                        RecordingDriveService::connection)).stream().findFirst();
    }

    private Optional<Connection> connectionOf(UUID ownerId) {
        return db.query("SELECT user_id, refresh_token, account_email FROM lesson_recording_drives WHERE user_id = ? AND refresh_token IS NOT NULL",
                RecordingDriveService::connection, ownerId).stream().findFirst();
    }

    private static Connection connection(java.sql.ResultSet row, int index) throws java.sql.SQLException {
        return new Connection(row.getObject("user_id", UUID.class), row.getString("refresh_token"), row.getString("account_email"));
    }

    /** What the settings show. {@code details} adds the account and the space, for the owner of the Drive only. */
    public Drive describe(UUID teacherId, boolean details) {
        Optional<Connection> connection = connectionFor(teacherId);
        if (connection.isEmpty()) return new Drive(api.configured(), false, null, null, null, false);
        Quota quota = quota(connection.get(), false);
        boolean full = quota != null && quota.freeBytes() < properties.minFreeBytes();
        if (!details) return new Drive(true, true, null, null, null, full);
        return new Drive(true, true, connection.get().email(), quota == null ? null : quota.usedBytes(),
                quota == null ? null : quota.limitBytes(), full);
    }

    /** Null when Google cannot be asked right now; a recording is then not refused for lack of room. */
    private Quota quota(Connection connection, boolean fresh) {
        Measured known = quotas.get(connection.userId());
        if (known != null && !fresh && clock.millis() - known.at() < QUOTA_FRESH_MS) return known.quota();
        try {
            Quota quota = api.quota(api.accessToken(connection.refreshToken()));
            quotas.put(connection.userId(), new Measured(quota, clock.millis()));
            return quota;
        } catch (DriveException e) {
            log.warn("Recording Drive could not be measured: kind={}", e.kind());
            return known == null ? null : known.quota();
        }
    }

    // --- Connecting ------------------------------------------------------------

    /** The address at Google where the account owner gives this site room for its own files. */
    public String beginConnection(UUID userId, boolean school) {
        if (!api.configured()) throw new ConflictException("RECORDING_DRIVE_NOT_CONFIGURED", "Google sign-in is not set up on this server");
        String state = STATE_PREFIX + UUID.randomUUID();
        db.update("""
            INSERT INTO lesson_recording_drives(user_id, school, oauth_state, oauth_state_expires_at) VALUES (?, ?, ?, ?)
            ON CONFLICT (user_id) DO UPDATE SET oauth_state = EXCLUDED.oauth_state, oauth_state_expires_at = EXCLUDED.oauth_state_expires_at
            """, userId, school, state, Timestamp.from(clock.instant().plusSeconds(900)));
        return api.authorizationUrl(state);
    }

    /** Google sends the owner back here. Returns the page of this site to go on to. */
    public String finishConnection(String state, String code, String error) {
        List<Map<String, Object>> rows = state == null ? List.of() : db.queryForList(
                "SELECT user_id, school FROM lesson_recording_drives WHERE oauth_state = ? AND oauth_state_expires_at > ?",
                state, Timestamp.from(clock.instant()));
        if (rows.isEmpty()) return frontend + "/?recordingDrive=error";
        UUID userId = (UUID) rows.get(0).get("user_id");
        boolean school = Boolean.TRUE.equals(rows.get(0).get("school"));
        String back = frontend + (school ? "/admin/recordings" : "/teacher/settings") + "?recordingDrive=";
        db.update("UPDATE lesson_recording_drives SET oauth_state = NULL, oauth_state_expires_at = NULL WHERE user_id = ?", userId);
        if (error != null && !error.isBlank() || code == null || code.isBlank()) return back + "error";
        try {
            String refreshToken = api.exchangeCode(code);
            if (refreshToken == null) return back + "error";
            String email = api.quota(api.accessToken(refreshToken)).accountEmail();
            // Another account's folders are of no use in this one.
            db.update("DELETE FROM lesson_recording_drive_folders WHERE user_id = ?", userId);
            if (school) db.update("DELETE FROM lesson_recording_drives WHERE school AND user_id <> ?", userId);
            db.update("UPDATE lesson_recording_drives SET refresh_token = ?, account_email = ?, connected_at = ? WHERE user_id = ?",
                    refreshToken, email, Timestamp.from(clock.instant()), userId);
            quotas.remove(userId);
            return back + "connected";
        } catch (DriveException e) {
            log.warn("Recording Drive could not be connected: kind={}", e.kind());
            return back + "error";
        }
    }

    /** Videos stay in the Drive of their owner; this site only forgets how to reach it. */
    public void disconnect(UUID teacherId) {
        connectionFor(teacherId).ifPresent(connection -> {
            try {
                api.revoke(connection.refreshToken());
            } catch (DriveException e) {
                log.warn("Recording Drive permission could not be taken back at Google");
            }
            db.update("DELETE FROM lesson_recording_drives WHERE user_id = ?", connection.userId());
            quotas.remove(connection.userId());
        });
    }

    // --- Files -----------------------------------------------------------------

    /** Opens the upload of one new video. Refuses when the Drive is not connected or has no room left. */
    public Upload openUpload(UUID teacherId, String teacherName, String lessonTitle, String mimeType, String origin, Instant now) {
        Connection connection = connectionFor(teacherId)
                .orElseThrow(() -> new ConflictException("RECORDING_DRIVE_MISSING", "No Google Drive is connected for recordings"));
        Quota quota = quota(connection, true);
        if (quota != null && quota.freeBytes() < properties.minFreeBytes()) {
            throw new ConflictException("RECORDING_DRIVE_FULL", "The Google Drive for recordings is full");
        }
        ZonedDateTime at = now.atZone(SCHOOL_ZONE);
        String name = String.format("%s %s %s.%s", at.toLocalDate(), String.format("%02d-%02d", at.getHour(), at.getMinute()),
                clean(lessonTitle, "Lesson"), mimeType.endsWith("mp4") ? "mp4" : "webm");
        try {
            String token = api.accessToken(connection.refreshToken());
            String fileId = api.newFileId(token);
            String session;
            try {
                session = api.startUpload(token, fileId, name, mimeType, folder(connection, token, teacherId, teacherName, at), origin(origin));
            } catch (DriveException e) {
                if (e.kind() != DriveException.Kind.NOT_FOUND) throw e;
                // The owner removed a folder in Drive: make the folders anew.
                db.update("DELETE FROM lesson_recording_drive_folders WHERE user_id = ?", connection.userId());
                session = api.startUpload(token, fileId, name, mimeType, folder(connection, token, teacherId, teacherName, at), origin(origin));
            }
            return new Upload(connection.userId(), fileId, session);
        } catch (DriveException e) {
            throw refused(e);
        }
    }

    /** Mindcrafti / Recordings / teacher / year / month on the school site; without the first three in a teacher's own Drive. */
    private String folder(Connection connection, String token, UUID teacherId, String teacherName, ZonedDateTime at) {
        List<String[]> steps = new ArrayList<>();
        if (ownDrives()) {
            steps.add(new String[] {"own", "Lesson recordings"});
        } else {
            steps.add(new String[] {"root", "Mindcrafti"});
            steps.add(new String[] {"root/recordings", "Recordings"});
            steps.add(new String[] {"teacher/" + teacherId, clean(teacherName, "Teacher")});
        }
        String base = steps.get(steps.size() - 1)[0];
        steps.add(new String[] {base + "/" + at.getYear(), String.valueOf(at.getYear())});
        steps.add(new String[] {base + "/" + at.getYear() + "/" + at.getMonthValue(), String.format("%02d", at.getMonthValue())});
        String parent = null;
        for (String[] step : steps) {
            List<String> known = db.queryForList("SELECT folder_id FROM lesson_recording_drive_folders WHERE user_id = ? AND path = ?",
                    String.class, connection.userId(), step[0]);
            if (known.isEmpty()) {
                String created = api.createFolder(token, step[1], parent);
                db.update("INSERT INTO lesson_recording_drive_folders(user_id, path, folder_id) VALUES (?, ?, ?) ON CONFLICT DO NOTHING",
                        connection.userId(), step[0], created);
                parent = created;
            } else parent = known.get(0);
        }
        return parent;
    }

    public long uploadedBytes(String session) {
        return api.uploadedBytes(session);
    }

    public boolean finishUpload(String session, long totalBytes) {
        return api.finishUpload(session, totalBytes);
    }

    public void cancelUpload(String session) {
        api.cancelUpload(session);
    }

    /** Null when the owner's Drive holds no such file, or cannot be reached any more. */
    public Long fileSize(UUID ownerId, String fileId) {
        Optional<Connection> connection = ownerId == null ? Optional.empty() : connectionOf(ownerId);
        return connection.isEmpty() ? null : api.fileSize(api.accessToken(connection.get().refreshToken()), fileId);
    }

    /** False when the Drive is no longer connected: the file then stays with its owner. */
    public boolean deleteFile(UUID ownerId, String fileId) {
        Optional<Connection> connection = ownerId == null ? Optional.empty() : connectionOf(ownerId);
        if (connection.isEmpty()) return false;
        api.deleteFile(api.accessToken(connection.get().refreshToken()), fileId);
        quotas.remove(ownerId);
        return true;
    }

    public static ConflictException refused(DriveException e) {
        return switch (e.kind()) {
            case FULL -> new ConflictException("RECORDING_DRIVE_FULL", "The Google Drive for recordings is full");
            case ACCESS_LOST -> new ConflictException("RECORDING_DRIVE_MISSING", "Google Drive has to be connected again");
            default -> new ConflictException("RECORDING_STORAGE_FAILED", "Google Drive does not answer");
        };
    }

    /** The browser's own address when it is one of this site's, so that Google answers exactly that browser. */
    private String origin(String asked) {
        if (asked != null && (asked.equals(siteOrigin()) || properties.allowedOrigins().contains(asked))) return asked;
        return siteOrigin();
    }

    private String siteOrigin() {
        URI uri = URI.create(frontend);
        return uri.getScheme() + "://" + uri.getAuthority();
    }

    private static String clean(String value, String fallback) {
        String text = value == null ? "" : value.replaceAll("[\\\\/:*?\"<>|\\p{Cntrl}]", " ").replaceAll("\\s+", " ").strip();
        if (text.length() > 80) text = text.substring(0, 80).strip();
        return text.isEmpty() ? fallback : text;
    }
}
