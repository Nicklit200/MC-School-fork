package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import java.util.Collection;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/** Per pupil switch for the automatic 09:00 personal workbook. Default: on. */
@Service
public class MorningWorkbookSettingsService {
    public record StudentSetting(UUID studentId, String studentName, boolean autoGenerate) {}
    public record UpdateRequest(Boolean autoGenerate) {}

    private final JdbcTemplate db;

    public MorningWorkbookSettingsService(JdbcTemplate db) {
        this.db = db;
    }

    public List<StudentSetting> list(AuthenticatedUser teacher) {
        requireTeacher(teacher);
        return db.query("""
            SELECT u.id, u.full_name, COALESCE(s.auto_generate, TRUE) AS auto_generate
            FROM users u LEFT JOIN student_morning_workbook_settings s ON s.student_id = u.id
            WHERE u.teacher_id=? AND u.role='STUDENT' AND u.archived=FALSE
            ORDER BY u.full_name
            """, (rs, i) -> new StudentSetting(rs.getObject("id", UUID.class), rs.getString("full_name"),
                rs.getBoolean("auto_generate")), teacher.id());
    }

    public StudentSetting get(AuthenticatedUser teacher, UUID studentId) {
        requireTeacher(teacher);
        List<StudentSetting> rows = db.query("""
            SELECT u.id, u.full_name, COALESCE(s.auto_generate, TRUE) AS auto_generate
            FROM users u LEFT JOIN student_morning_workbook_settings s ON s.student_id = u.id
            WHERE u.id=? AND u.teacher_id=? AND u.role='STUDENT'
            """, (rs, i) -> new StudentSetting(rs.getObject("id", UUID.class), rs.getString("full_name"),
                rs.getBoolean("auto_generate")), studentId, teacher.id());
        if (rows.isEmpty()) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Student not found");
        return rows.get(0);
    }

    @Transactional
    public StudentSetting update(AuthenticatedUser teacher, UUID studentId, UpdateRequest request) {
        if (request == null || request.autoGenerate() == null)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "autoGenerate is required");
        get(teacher, studentId); // ownership check
        db.update("""
            INSERT INTO student_morning_workbook_settings(student_id,auto_generate,updated_by,updated_at)
            VALUES (?,?,?,now())
            ON CONFLICT (student_id) DO UPDATE
            SET auto_generate=EXCLUDED.auto_generate,updated_by=EXCLUDED.updated_by,updated_at=now()
            """, studentId, request.autoGenerate(), teacher.id());
        return get(teacher, studentId);
    }

    /** Pupils from the given ids whose teacher switched automatic generation off. */
    public Set<UUID> autoDisabled(Collection<UUID> studentIds) {
        Set<UUID> disabled = new HashSet<>();
        if (studentIds == null || studentIds.isEmpty()) return disabled;
        String marks = String.join(",", java.util.Collections.nCopies(studentIds.size(), "?"));
        db.query("SELECT student_id FROM student_morning_workbook_settings WHERE auto_generate=FALSE AND student_id IN (" + marks + ")",
                rs -> { disabled.add(rs.getObject("student_id", UUID.class)); }, studentIds.toArray());
        return disabled;
    }

    static Map<String, Object> toMap(StudentSetting setting) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("studentId", setting.studentId().toString());
        result.put("studentName", setting.studentName());
        result.put("autoGenerate", setting.autoGenerate());
        return result;
    }

    private static void requireTeacher(AuthenticatedUser teacher) {
        if (teacher == null || teacher.role() != Role.TEACHER)
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Teacher account required");
    }
}
