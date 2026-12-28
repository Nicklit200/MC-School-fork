package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.common.FullVersionTeachers;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;

/**
 * Feature switches for single teacher accounts, stored in teacher_features and keyed by account id.
 * A feature can be turned on for another teacher by an admin without a code change.
 */
@Service
public class TeacherFeatureService {
    /** Page solutions in the answers panel instead of a separate answers PDF, plus automatic analysis of uploads. */
    public static final String WORKBOOK_AUTO_SOLUTIONS = "WORKBOOK_AUTO_SOLUTIONS";
    /** The AI checks a homework when the pupil hands it in and counts right and wrong answers. */
    public static final String HOMEWORK_AUTO_CHECK = "HOMEWORK_AUTO_CHECK";
    static final Set<String> KNOWN = Set.of(WORKBOOK_AUTO_SOLUTIONS, HOMEWORK_AUTO_CHECK);
    private static final Duration TTL = Duration.ofSeconds(30);

    private record Entry(boolean on, Instant at) {}

    private final JdbcTemplate db;
    private final Map<String, Entry> cache = new ConcurrentHashMap<>();

    public TeacherFeatureService(JdbcTemplate db) {
        this.db = db;
        WorkbookPageSolutionService.useFeatures(this);
    }

    public boolean enabled(UUID teacherId, String feature) {
        if (teacherId == null || feature == null) return false;
        String key = teacherId + "|" + feature;
        Entry hit = cache.get(key);
        if (hit != null && hit.at().plus(TTL).isAfter(Instant.now())) return hit.on();
        List<Boolean> rows;
        try {
            rows = db.queryForList("SELECT enabled FROM teacher_features WHERE teacher_id=? AND feature=?",
                    Boolean.class, teacherId, feature);
        } catch (org.springframework.dao.DataAccessException ex) {
            // The database is not reachable: keep the default instead of failing the caller.
            return defaultOn(teacherId, feature);
        }
        boolean on = rows.isEmpty() ? defaultOn(teacherId, feature) : Boolean.TRUE.equals(rows.get(0));
        cache.put(key, new Entry(on, Instant.now()));
        return on;
    }

    /** Without a row: on for the teachers with the full version, off for everyone else. */
    static boolean defaultOn(UUID teacherId, String feature) {
        return KNOWN.contains(feature) && FullVersionTeachers.includes(teacherId);
    }

    /** Turns a feature on or off for one teacher account. Returns false when the id is not a teacher. */
    public boolean set(UUID teacherId, String feature, boolean on) {
        if (!KNOWN.contains(feature)) throw new IllegalArgumentException("Unknown feature: " + feature);
        int rows = db.update("""
            INSERT INTO teacher_features(teacher_id, feature, enabled)
            SELECT id, ?, ? FROM users WHERE id=? AND role='TEACHER'
            ON CONFLICT (teacher_id, feature) DO UPDATE SET enabled=EXCLUDED.enabled, enabled_at=now()
            """, feature, on, teacherId);
        cache.remove(teacherId + "|" + feature);
        return rows == 1;
    }

    public List<Map<String, Object>> list() {
        return db.queryForList("""
            SELECT f.teacher_id AS "teacherId", f.feature, f.enabled, f.enabled_at AS "changedAt"
            FROM teacher_features f ORDER BY f.feature, f.enabled_at
            """);
    }
}
