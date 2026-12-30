package com.mcschool.flashcard.liveclasses;

import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.dto.BrowserRecordingDtos.*;
import java.sql.Timestamp;
import java.util.List;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/**
 * What an administrator of the school decides about lesson recordings: the general switch, which
 * teachers may record, the school's Google Drive, and the saved videos. The service for independent
 * teachers has no such page: there every teacher uses their own Drive.
 */
@Component
public class BrowserRecordingAdmin {

    private final BrowserRecordingService recordings;
    private final RecordingDriveService drives;
    private final JdbcTemplate db;

    public BrowserRecordingAdmin(BrowserRecordingService recordings, RecordingDriveService drives, JdbcTemplate db) {
        this.recordings = recordings;
        this.drives = drives;
        this.db = db;
    }

    @Transactional(readOnly = true)
    public AdminOverview overview() {
        school();
        List<AdminTeacher> teachers = db.query("""
            SELECT u.id, u.full_name, COALESCE(s.allowed, FALSE) AS allowed
            FROM users u LEFT JOIN lesson_recording_settings s ON s.teacher_id = u.id
            WHERE u.role = 'TEACHER' AND NOT u.archived ORDER BY u.full_name
            """, (row, index) -> new AdminTeacher(row.getObject("id", UUID.class), row.getString("full_name"), row.getBoolean("allowed")));
        List<AdminRecording> saved = db.query("""
            SELECT r.id, r.class_id, c.title, u.id AS teacher_id, u.full_name, r.status, r.started_at, r.duration_seconds,
                   r.byte_size, r.incomplete, r.drive_file_id
            FROM online_class_recordings r JOIN online_classes c ON c.id = r.class_id JOIN users u ON u.id = r.requested_by
            WHERE r.source = 'BROWSER' AND r.status <> 'DELETED' ORDER BY r.requested_at DESC LIMIT 200
            """, (row, index) -> {
                Timestamp started = row.getTimestamp("started_at");
                String status = row.getString("status"), file = row.getString("drive_file_id");
                return new AdminRecording(row.getObject("id", UUID.class), row.getObject("class_id", UUID.class), row.getString("title"),
                        row.getObject("teacher_id", UUID.class), row.getString("full_name"), status,
                        started == null ? null : started.toInstant(), row.getObject("duration_seconds", Long.class),
                        row.getObject("byte_size", Long.class), row.getBoolean("incomplete"),
                        "READY".equals(status) && file != null ? BrowserRecordingService.linksOf(file) : null);
            });
        return new AdminOverview(recordings.serverEnabled(), recordings.switchedOn(), drives.describe(null, true), teachers, saved);
    }

    @Transactional
    public void setEnabled(boolean enabled) {
        school();
        db.update("UPDATE lesson_recording_policy SET enabled = ?, updated_at = now()", enabled);
    }

    @Transactional
    public void setTeacher(UUID teacherId, boolean allowed) {
        school();
        int rows = db.update("""
            INSERT INTO lesson_recording_settings(teacher_id, allowed) SELECT id, ? FROM users WHERE id = ? AND role = 'TEACHER'
            ON CONFLICT (teacher_id) DO UPDATE SET allowed = EXCLUDED.allowed, updated_at = now()
            """, allowed, teacherId);
        if (rows == 0) throw new ResourceNotFoundException("Teacher not found");
    }

    /** The administrator's own Google account becomes the school's Drive for recordings. */
    @Transactional
    public ConnectLink connectDrive(UUID administratorId) {
        school();
        return new ConnectLink(drives.beginConnection(administratorId, true));
    }

    @Transactional
    public void disconnectDrive() {
        school();
        drives.disconnect(null);
    }

    @Transactional
    public void delete(UUID recordingId) {
        school();
        recordings.deleteAsAdministrator(recordingId);
    }

    private void school() {
        if (drives.ownDrives()) throw new ResourceNotFoundException("Not found");
    }
}
