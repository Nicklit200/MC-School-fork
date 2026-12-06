package com.mcschool.flashcard.skills;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Files;
import java.nio.file.Path;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.UUID;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.Assumptions;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceTransactionManager;
import org.springframework.jdbc.datasource.DriverManagerDataSource;
import tools.jackson.databind.json.JsonMapper;

class SkillProgressBackfillTest {
    private static final Instant LESSON_1 = Instant.parse("2026-11-24T17:00:00Z");
    private static final Instant LESSON_2 = Instant.parse("2026-12-01T17:00:00Z");

    private JdbcTemplate jdbc;
    private SkillProgressBackfill backfill;
    private UUID teacherId;
    private UUID studentId;

    @BeforeEach
    void setup() throws Exception {
        String url = System.getenv("SKILLS_TEST_DATABASE_URL");
        Assumptions.assumeTrue(url != null && url.startsWith("jdbc:postgresql://localhost:"),
                "Only runs against the explicitly configured local CI test database");
        var dataSource = new DriverManagerDataSource(url, "skills_test", "skills_test");
        jdbc = new JdbcTemplate(dataSource);
        jdbc.execute("""
            DROP TABLE IF EXISTS one_time_maintenance_runs;
            DROP TABLE IF EXISTS student_skill_evidence;
            DROP TABLE IF EXISTS skill_progress_shares;
            DROP TABLE IF EXISTS student_skill_mastery_history;
            DROP TABLE IF EXISTS student_skill_mastery;
            DROP TABLE IF EXISTS skill_board_revisions;
            DROP TABLE IF EXISTS skill_boards;
            DROP TABLE IF EXISTS users;
            CREATE TABLE users (id UUID PRIMARY KEY, role VARCHAR(20) NOT NULL DEFAULT 'STUDENT',
                                archived BOOLEAN NOT NULL DEFAULT false);
            CREATE TABLE student_skill_mastery (
                student_id UUID NOT NULL, board_id VARCHAR(64) NOT NULL, skill_id VARCHAR(128) NOT NULL,
                mastery INTEGER NOT NULL, updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_by UUID,
                PRIMARY KEY(student_id, board_id, skill_id));
            CREATE TABLE student_skill_mastery_history (
                id BIGSERIAL PRIMARY KEY, student_id UUID NOT NULL, board_id VARCHAR(64) NOT NULL,
                skill_id VARCHAR(128) NOT NULL, previous_mastery INTEGER NOT NULL, mastery INTEGER NOT NULL,
                updated_at TIMESTAMPTZ NOT NULL DEFAULT now(), updated_by UUID);
            """);
        jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/V65__add_skill_boards.sql")));
        jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/V116__skill_mastery_evidence.sql")));
        jdbc.execute(Files.readString(Path.of("src/main/resources/db/migration/V137__one_time_maintenance_runs.sql")));
        teacherId = UUID.randomUUID();
        studentId = UUID.randomUUID();
        jdbc.update("INSERT INTO users(id,role) VALUES (?,'TEACHER'),(?,'STUDENT')", teacherId, studentId);
        backfill = new SkillProgressBackfill(jdbc,
                new SkillBoardService(jdbc, JsonMapper.builder().build()),
                new DataSourceTransactionManager(dataSource));
    }

    @AfterEach
    void dropOwnTables() {
        // Other tests share this database and drop the board tables these reference.
        if (jdbc != null) jdbc.execute("""
            DROP TABLE IF EXISTS one_time_maintenance_runs;
            DROP TABLE IF EXISTS student_skill_evidence;
            """);
    }

    private void observe(String skillId, String autonomy, Instant at, String key) {
        jdbc.update("""
            INSERT INTO student_skill_evidence(id,student_id,board_id,skill_id,source_type,source_ref,autonomy,
                explanation,observed_at,recorded_at,recorded_by,idempotency_key)
            VALUES (?,?,'grade-6',?,'LESSON',?,?,'observed',?,?,?,?)
            """, UUID.randomUUID(), studentId, skillId, UUID.randomUUID() + ":student-speech", autonomy,
                Timestamp.from(at), Timestamp.from(at), teacherId, key);
    }

    private Integer mastery(String skillId) {
        return jdbc.query("SELECT mastery FROM student_skill_mastery WHERE student_id=? AND skill_id=?",
                rs -> rs.next() ? rs.getInt(1) : null, studentId, skillId);
    }

    @Test
    void replaysPostLessonObservationsInLessonOrderOnlyOnce() {
        observe("skill-1-1", "HINTED", LESSON_1, "post-lesson:a:skill-1-1");
        observe("skill-1-1", "INDEPENDENT", LESSON_2, "post-lesson:b:skill-1-1");
        observe("skill-1-2", "AFTER_EXPLANATION", LESSON_1, "post-lesson:a:skill-1-2");
        observe("skill-1-2", "HINTED", LESSON_2, "post-lesson:b:skill-1-2");
        // Observations made by hand through the connector are not part of this backfill.
        observe("skill-1-3", "INDEPENDENT", LESSON_1, "manual-connector-note-1");
        // A teacher's later value is kept.
        observe("skill-1-4", "INDEPENDENT", LESSON_1, "post-lesson:a:skill-1-4");
        jdbc.update("""
            INSERT INTO student_skill_mastery(student_id,board_id,skill_id,mastery,updated_at,updated_by)
            VALUES (?,'grade-6','skill-1-4',20,now(),?)
            """, studentId, teacherId);

        assertThat(backfill.run()).isEqualTo(3);

        assertThat(mastery("skill-1-1")).isEqualTo(60);
        assertThat(mastery("skill-1-2")).isEqualTo(40);
        assertThat(mastery("skill-1-3")).isNull();
        assertThat(mastery("skill-1-4")).isEqualTo(20);
        // The history shows each change under the time of the lesson it came from.
        assertThat(jdbc.queryForList("""
            SELECT previous_mastery||'>'||mastery FROM student_skill_mastery_history
            WHERE skill_id='skill-1-1' ORDER BY updated_at
            """, String.class)).containsExactly("0>30", "30>60");
        assertThat(jdbc.queryForObject("""
            SELECT min(updated_at) FROM student_skill_mastery_history WHERE skill_id='skill-1-1'
            """, Timestamp.class).toInstant()).isEqualTo(LESSON_1);
        assertThat(jdbc.queryForList("""
            SELECT mastery_after FROM student_skill_evidence
            WHERE skill_id='skill-1-1' ORDER BY observed_at
            """, Integer.class)).containsExactly(30, 60);

        assertThat(backfill.run()).isEqualTo(-1);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM student_skill_mastery_history", Integer.class))
                .isEqualTo(3);
    }
}
