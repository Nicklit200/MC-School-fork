package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.OnlineClass;
import com.mcschool.flashcard.liveclasses.OnlineClassRepository;
import com.mcschool.flashcard.skills.SkillBoardService;
import com.mcschool.flashcard.skills.SkillProgressShareService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.sql.Timestamp;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.TestPropertySource;
import org.springframework.web.server.ResponseStatusException;

/** After a trial the teacher sets the guest's grade, the lesson is reviewed and a parent link is issued. */
@TestPropertySource(properties = "app.security.jwt.secret=trial-report-test-secret-0123456789abcdef0123456789")
class TrialLessonReportIntegrationTest extends AbstractIntegrationTest {
    private static final String EVENT = "trial-report-event";

    @Autowired private UserRepository users;
    @Autowired private OnlineClassRepository classes;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private SkillBoardService boards;
    @Autowired private SkillProgressShareService shares;
    @Autowired private TrialLessonReportService reports;

    private User teacher;
    private User guest;
    private OnlineClass room;

    @BeforeEach
    void seedEndedTrialWithAGuestWhoGaveNoGrade() {
        teacher = users.save(User.activeTeacher("Teacher", "teacher@trial-report.test", "trial-report", "hash"));
        guest = users.save(User.trialGuest("Anna", teacher));
        // Boards are not cleared between tests; grade 13 has no seeded board.
        jdbc.update("DELETE FROM skill_board_revisions WHERE board_id='grade-13-test'");
        jdbc.update("DELETE FROM skill_boards WHERE id='grade-13-test'");
        boards.create("grade-13-test", new SkillBoardService.Board(1, "Math 13", 13, "test",
                List.of(new SkillBoardService.Node("skill-fractions", "skill", "Дроби", "Brüche",
                        "Сложение дробей", "1/4+1/6", "Math 13", "blue", 0, 0, false)), List.of()),
                teacher.getId());

        Instant start = Instant.now().minus(2, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
        room = OnlineClass.forStudent(teacher, EVENT, EVENT, "Пробный урок", start, start.plusSeconds(3600), guest);
        room.start(start);
        room.end(start.plusSeconds(3600));
        room = classes.saveAndFlush(room);
        jdbc.update("""
            INSERT INTO online_class_participants(id,class_id,user_id,class_role,first_joined_at)
            VALUES (?,?,?,'STUDENT',?)
            """, UUID.randomUUID(), room.getId(), guest.getId(), Timestamp.from(start));
        jdbc.update("""
            INSERT INTO trial_lesson_invitations
                (event_id,teacher_id,class_id,token_hash,expires_at,guest_user_id,claimed_at)
            VALUES (?,?,?,?,?,?,?)
            """, EVENT, teacher.getId(), room.getId(), "a".repeat(64),
                Timestamp.from(Instant.parse("2099-01-01T00:00:00Z")), guest.getId(), Timestamp.from(start));
    }

    private AuthenticatedUser asTeacher() {
        return new AuthenticatedUser(teacher.getId(), null, Role.TEACHER);
    }

    @Test
    void settingTheGradeQueuesTheReviewAndTheParentLinkShowsTheGuestsMap() {
        var before = reports.report(asTeacher(), EVENT);
        assertThat(before.guestJoined()).isTrue();
        assertThat(before.guestName()).isEqualTo("Anna");
        assertThat(before.grade()).isNull();
        assertThat(before.boardId()).isNull();
        assertThatThrownBy(() -> reports.parentShare(asTeacher(), EVENT))
                .isInstanceOf(ResponseStatusException.class).hasMessageContaining("grade");

        var after = reports.changeGrade(asTeacher(), EVENT, 13);
        assertThat(after.grade()).isEqualTo(13);
        assertThat(after.boardId()).isEqualTo("grade-13-test");
        assertThat(after.review()).isEqualTo("QUEUED");
        assertThat(jdbc.queryForObject("""
            SELECT roster_json::text FROM post_lesson_skill_review_jobs WHERE class_id=? AND state='QUEUED'
            """, String.class, room.getId())).contains(guest.getId().toString());

        String token = reports.parentShare(asTeacher(), EVENT).token();
        var progress = shares.read(token);
        assertThat(progress.boardId()).isEqualTo("grade-13-test");
        assertThat(progress.student().fullName()).isEqualTo("Anna");
        assertThat(progress.student().grade()).isEqualTo(13);
    }

    @Test
    void aFinishedReviewIsQueuedAgainWhenTheGradeChanges() {
        reports.changeGrade(asTeacher(), EVENT, 13);
        jdbc.update("UPDATE post_lesson_skill_review_jobs SET state='DONE',finished_at=now() WHERE class_id=?",
                room.getId());
        jdbc.update("""
            INSERT INTO post_lesson_skill_review_students(class_id,student_id,board_id,state,analysis_version)
            VALUES (?,?,NULL,'NO_BOARD',2)
            """, room.getId(), guest.getId());
        assertThat(reports.report(asTeacher(), EVENT).review()).isEqualTo("NO_BOARD");

        // Same grade again: nothing to redo.
        assertThat(reports.changeGrade(asTeacher(), EVENT, 13).review()).isEqualTo("NO_BOARD");

        boards.create("grade-12-test", new SkillBoardService.Board(1, "Math 12", 12, "test",
                List.of(new SkillBoardService.Node("skill-x", "skill", "X", "X", "", "", "", "blue", 0, 0, false)),
                List.of()), teacher.getId());
        try {
            assertThat(reports.changeGrade(asTeacher(), EVENT, 12).review()).isEqualTo("QUEUED");
        } finally {
            jdbc.update("DELETE FROM skill_board_revisions WHERE board_id='grade-12-test'");
            jdbc.update("DELETE FROM skill_boards WHERE id='grade-12-test'");
        }
    }

    @Test
    void manualDiagnosticUsesAnIsolatedGuestAndNeverCreatesAttendanceOrClaimsInvitation() {
        String event = "trial-report-manual-event";
        Instant start = Instant.now().minus(2, ChronoUnit.HOURS);
        OnlineClass ended = OnlineClass.forTeacherOnly(teacher, event, event, "Пробный урок",
                start, start.plusSeconds(3600));
        ended.start(start);
        ended.end(start.plusSeconds(3600));
        ended = classes.saveAndFlush(ended);
        UUID roomId = ended.getId();
        jdbc.update("""
            INSERT INTO trial_lesson_invitations
                (event_id,teacher_id,class_id,token_hash,expires_at)
            VALUES (?,?,?,?,?)
            """, event, teacher.getId(), roomId, "b".repeat(64),
                Timestamp.from(Instant.parse("2099-01-01T00:00:00Z")));

        var before = reports.report(asTeacher(), event);
        assertThat(before.manualAvailable()).isTrue();
        assertThat(before.guestJoined()).isFalse();
        var manual = reports.createManual(asTeacher(), event, "Sofia", 13);
        assertThat(manual.manualDiagnostic()).isTrue();
        assertThat(manual.guestJoined()).isFalse();
        assertThat(manual.guestId()).isNotNull();
        assertThat(reports.createManual(asTeacher(), event, "Sofia", 13).guestId()).isEqualTo(manual.guestId());
        assertThatThrownBy(() -> reports.createManual(asTeacher(), event, "Another child", 13))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(reports.manualSkills(asTeacher(), event).skills()).singleElement()
                .satisfies(skill -> assertThat(skill.mastery()).isNull());
        assertThatThrownBy(() -> reports.parentShare(asTeacher(), event))
                .isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> reports.saveManualSkill(asTeacher(), event, "other-board", "skill-fractions",
                50, "Observed", "manual-observation-bad")).isInstanceOf(ResponseStatusException.class);
        var scored = reports.saveManualSkill(asTeacher(), event, "grade-13-test", "skill-fractions",
                0, "Not solved independently", "manual-observation-001");
        assertThat(scored.observations()).isEqualTo(1);
        assertThat(scored.review()).isEqualTo("RECORDED");
        String token = reports.parentShare(asTeacher(), event).token();
        assertThat(reports.parentLink(asTeacher(), event)).isEqualTo("/#skillProgress=" + token);
        var progress = shares.read(token);
        assertThat(progress.student().fullName()).isEqualTo("Sofia");
        assertThat(progress.mastery()).containsEntry("skill-fractions", 0);
        assertThat(progress.assessedSkills()).isEqualTo(1);

        User other = users.save(User.activeTeacher("Other manual", "other-manual@trial-report.test", "trial-other-manual", "hash"));
        var stranger = new AuthenticatedUser(other.getId(), null, Role.TEACHER);
        assertThatThrownBy(() -> reports.manualSkills(stranger, event)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> reports.parentLink(stranger, event)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> reports.createManual(stranger, event, "Other", 13)).isInstanceOf(ResourceNotFoundException.class);

        assertThat(jdbc.queryForObject("""
            SELECT count(*) FROM trial_lesson_invitations
            WHERE teacher_id=? AND event_id=? AND guest_user_id IS NULL AND claimed_at IS NULL
              AND manual_guest_user_id=?
            """, Integer.class, teacher.getId(), event, manual.guestId())).isEqualTo(1);
        assertThat(classes.findById(roomId).orElseThrow().isTeacherOnly()).isTrue();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM online_class_participants WHERE class_id=? AND user_id=?",
                Integer.class, roomId, manual.guestId())).isZero();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM post_lesson_skill_review_jobs WHERE class_id=?",
                Integer.class, roomId)).isZero();
        reports.revokeParentLink(asTeacher(), event);
        assertThatThrownBy(() -> shares.read(token)).isInstanceOf(ResponseStatusException.class);
        assertThatThrownBy(() -> reports.parentLink(asTeacher(), event)).isInstanceOf(ResponseStatusException.class);
    }

    @Test
    void anotherTeacherCannotReadOrShareThisTrial() {
        User other = users.save(User.activeTeacher("Other", "other@trial-report.test", "trial-other", "hash"));
        var stranger = new AuthenticatedUser(other.getId(), null, Role.TEACHER);
        assertThatThrownBy(() -> reports.report(stranger, EVENT)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> reports.parentShare(stranger, EVENT)).isInstanceOf(ResourceNotFoundException.class);
    }
}
