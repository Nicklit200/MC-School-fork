package com.mcschool.flashcard.skills;

import java.sql.Timestamp;
import java.time.Instant;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.context.event.ApplicationReadyEvent;
import org.springframework.context.event.EventListener;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Applies {@link SkillProgressRule} once to post-lesson observations that were
 * recorded under the old rule and therefore never moved a percentage.
 *
 * Observations are replayed per pupil in lesson order. A percentage that a
 * teacher set after an observation was recorded is left alone. Each change is
 * written to the mastery history at the observation's own time, so the map's
 * history shows it under the lesson it came from.
 */
@Component
public class SkillProgressBackfill {
    static final String RUN_NAME = "post-lesson-skill-progress-v1";
    private static final Logger LOG = LoggerFactory.getLogger(SkillProgressBackfill.class);

    private record Row(UUID id, UUID studentId, String boardId, String skillId, String autonomy,
                       Instant recordedAt, UUID recordedBy) {}
    private record Current(int mastery, Instant updatedAt) {}

    private final JdbcTemplate jdbc;
    private final SkillBoardService boards;
    private final TransactionTemplate tx;

    public SkillProgressBackfill(JdbcTemplate jdbc, SkillBoardService boards, PlatformTransactionManager manager) {
        this.jdbc = jdbc;
        this.boards = boards;
        this.tx = new TransactionTemplate(manager);
    }

    @EventListener(ApplicationReadyEvent.class)
    public void onStartup() {
        try {
            Integer changed = tx.execute(status -> run());
            if (changed != null && changed >= 0) LOG.info("Skill progress backfill done changes={}", changed);
        } catch (RuntimeException failure) {
            // A failed backfill rolls back whole, including its run marker, and is retried on the next start.
            LOG.warn("Skill progress backfill failed type={}", failure.getClass().getSimpleName());
        }
    }

    /** Returns the number of percentages changed, or -1 when the backfill already ran. */
    int run() {
        int claimed = jdbc.update("""
                INSERT INTO one_time_maintenance_runs(name) VALUES (?)
                ON CONFLICT(name) DO NOTHING
                """, RUN_NAME);
        if (claimed != 1) return -1;
        List<Row> rows = jdbc.query("""
                SELECT e.id,e.student_id,e.board_id,e.skill_id,e.autonomy,e.recorded_at,e.recorded_by
                FROM student_skill_evidence e
                JOIN users s ON s.id=e.student_id
                WHERE e.source_type='LESSON' AND e.idempotency_key LIKE 'post-lesson:%'
                  AND e.mastery_after IS NULL AND e.supersedes_id IS NULL
                  AND s.role='STUDENT' AND NOT s.archived
                ORDER BY e.student_id,e.board_id,e.observed_at,e.recorded_at,e.id
                """, (rs, i) -> new Row(rs.getObject("id", UUID.class), rs.getObject("student_id", UUID.class),
                rs.getString("board_id"), rs.getString("skill_id"), rs.getString("autonomy"),
                rs.getTimestamp("recorded_at").toInstant(), rs.getObject("recorded_by", UUID.class)));
        Map<String, Set<String>> activeSkills = new HashMap<>();
        Map<String, Map<String, Current>> mastery = new HashMap<>();
        int changed = 0;
        for (Row row : rows) {
            Set<String> skills = activeSkills.computeIfAbsent(row.boardId(), this::activeSkills);
            if (!skills.contains(row.skillId())) continue;
            Map<String, Current> current = mastery.computeIfAbsent(row.studentId() + "|" + row.boardId(),
                    key -> load(row.studentId(), row.boardId()));
            Current before = current.get(row.skillId());
            // The teacher changed this skill after the lesson was reviewed: their value wins.
            if (before != null && before.updatedAt().isAfter(row.recordedAt())) continue;
            Integer next = SkillProgressRule.next(before == null ? null : before.mastery(), row.autonomy(), null);
            if (next == null || (before != null && next == before.mastery())) continue;
            Timestamp at = Timestamp.from(row.recordedAt());
            jdbc.update("""
                    INSERT INTO student_skill_mastery(student_id,board_id,skill_id,mastery,updated_at,updated_by)
                    VALUES (?,?,?,?,now(),?)
                    ON CONFLICT(student_id,board_id,skill_id)
                    DO UPDATE SET mastery=excluded.mastery,updated_at=now(),updated_by=excluded.updated_by
                    """, row.studentId(), row.boardId(), row.skillId(), next, row.recordedBy());
            jdbc.update("""
                    INSERT INTO student_skill_mastery_history(
                        student_id,board_id,skill_id,previous_mastery,mastery,updated_at,updated_by)
                    VALUES (?,?,?,?,?,?,?)
                    """, row.studentId(), row.boardId(), row.skillId(),
                    before == null ? 0 : before.mastery(), next, at, row.recordedBy());
            jdbc.update("UPDATE student_skill_evidence SET mastery_after=? WHERE id=? AND mastery_after IS NULL",
                    next, row.id());
            current.put(row.skillId(), new Current(next, row.recordedAt()));
            changed++;
        }
        jdbc.update("UPDATE one_time_maintenance_runs SET detail=? WHERE name=?",
                "observations=" + rows.size() + " changes=" + changed, RUN_NAME);
        return changed;
    }

    private Set<String> activeSkills(String boardId) {
        Set<String> ids = new HashSet<>();
        try {
            for (var node : boards.get(boardId).data().nodes())
                if ("skill".equals(node.kind()) && !node.archived()) ids.add(node.id());
        } catch (RuntimeException missingBoard) {
            // A deleted board has no skills to update.
        }
        return ids;
    }

    private Map<String, Current> load(UUID studentId, String boardId) {
        Map<String, Current> result = new HashMap<>();
        jdbc.query("""
                SELECT skill_id,mastery,updated_at FROM student_skill_mastery
                WHERE student_id=? AND board_id=?
                """, rs -> {
            result.put(rs.getString("skill_id"),
                    new Current(rs.getInt("mastery"), rs.getTimestamp("updated_at").toInstant()));
        }, studentId, boardId);
        return result;
    }
}
