package com.mcschool.flashcard.parents;

import static org.assertj.core.api.Assertions.assertThat;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.homeworks.HomeworkAutoCheckService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;

/** Parents see the stored check of their own child's homework, and only of the submission it belongs to. */
class ParentHomeworkCheckIntegrationTest extends AbstractIntegrationTest {
    @Autowired private ParentService parents;
    @Autowired private HomeworkAutoCheckService checks;
    @Autowired private UserRepository users;
    @Autowired private JdbcTemplate db;

    @Test
    void parentsSeeTheResultAndTheMistakesOfTheirOwnChild() {
        User teacher = users.save(User.activeTeacher("Teacher", null, "check-teacher", "x"));
        User mother = users.save(User.activeParent("Mother", "check-mother", "x", teacher));
        User stranger = users.save(User.activeParent("Stranger", "check-stranger", "x", teacher));
        User child = User.managedStudent("Child", teacher);
        child.linkParent(mother);
        users.save(child);
        UUID checked = homework(child), resubmitted = homework(child), unchecked = homework(child), running = homework(child);
        check(checked, "READY", 1, 3, "h.submitted_at");
        check(resubmitted, "READY", 3, 3, "h.submitted_at - interval '1 day'");
        check(running, "RUNNING", null, null, "h.submitted_at");

        var homeworks = parents.children(principal(mother)).get(0).homeworks();
        assertThat(homeworks).hasSize(4);
        var result = find(homeworks, checked);
        assertThat(result.correct()).isEqualTo(1);
        assertThat(result.total()).isEqualTo(3);
        assertThat(result.byTeacher()).isFalse();
        assertThat(result.mistakes()).extracting(ParentHomeworkCheck.Mistake::number).containsExactly("2", "3");
        assertThat(result.mistakes().get(0).task()).isEqualTo("2+3");
        assertThat(result.mistakes().get(1).missing()).isTrue();
        assertThat(result.mistakes().get(1).task()).as("checked before the exercise was stored").isEmpty();
        assertThat(find(homeworks, resubmitted)).as("belongs to an older submission").isNull();
        assertThat(find(homeworks, unchecked)).isNull();
        assertThat(find(homeworks, running).running()).isTrue();

        assertThat(parents.children(principal(stranger))).isEmpty();
        assertThat(checks.checksFor(teacher.getId(), child.getId())).hasSize(2);
        assertThat(checks.checksFor(UUID.randomUUID(), child.getId())).as("another teacher").isEmpty();
    }

    private static ParentHomeworkCheck find(List<ParentHomeworkStatusResponse> homeworks, UUID id) {
        return homeworks.stream().filter(item -> item.homeworkId().equals(id)).findFirst().orElseThrow().check();
    }

    private static AuthenticatedUser principal(User user) { return new AuthenticatedUser(user.getId(), user.getEmail(), Role.PARENT); }

    private UUID homework(User child) {
        UUID id = UUID.randomUUID();
        db.update("""
                INSERT INTO homeworks(id, student_id, start_date, worksheet_pdf, worksheet_filename, submitted_pdf, submitted_at, created_at, updated_at)
                VALUES (?, ?, CURRENT_DATE, 'x'::bytea, 'sheet.pdf', 'x'::bytea, now(), now(), now())
                """, id, child.getId());
        return id;
    }

    private void check(UUID homework, String state, Integer correct, Integer total, String submitted) {
        db.update("""
                INSERT INTO homework_checks(homework_id, state, correct, total, tasks, submitted_at)
                SELECT h.id, ?, ?, ?, CAST(? AS jsonb), """ + submitted + " FROM homeworks h WHERE h.id = ?", state, correct, total,
                """
                [{"number":"1","status":"correct"},{"number":"2","status":"wrong","task":"2+3","studentAnswer":"4","correctAnswer":"5"},
                 {"number":"3","status":"missing","correctAnswer":"6"}]
                """, homework);
    }
}
