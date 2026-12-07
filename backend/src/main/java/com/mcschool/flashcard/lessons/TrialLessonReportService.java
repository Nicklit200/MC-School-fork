package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.OnlineClassStatus;
import com.mcschool.flashcard.liveclasses.OnlineClassRepository;
import com.mcschool.flashcard.skills.SkillBoardService;
import com.mcschool.flashcard.skills.SkillProgressShareService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * After a trial lesson: the guest's skill review and a read-only parent link to
 * the guest's skill map. Works only for the teacher's own trial and its guest.
 */
@Service
public class TrialLessonReportService {
    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final OnlineClassRepository classes;
    private final SkillBoardService boards;
    private final SkillProgressShareService shares;
    private final PostLessonSkillReviewService reviews;

    public TrialLessonReportService(JdbcTemplate jdbc, UserRepository users, OnlineClassRepository classes,
                                    SkillBoardService boards, SkillProgressShareService shares,
                                    PostLessonSkillReviewService reviews) {
        this.jdbc = jdbc;
        this.users = users;
        this.classes = classes;
        this.boards = boards;
        this.shares = shares;
        this.reviews = reviews;
    }

    /**
     * review: NOT_ENDED, QUEUED (waiting or running), RECORDED, NO_EVIDENCE,
     * NO_BOARD or ERROR. observations counts skills seen in the lesson.
     */
    public record Report(boolean guestJoined, String guestName, Integer grade, String boardId,
                         String review, int observations) {
        static Report noGuest() { return new Report(false, null, null, null, "NOT_ENDED", 0); }
    }

    private record Trial(UUID classId, User guest) {}

    private Trial trial(AuthenticatedUser teacher, String eventId) {
        if (teacher == null || teacher.role() != Role.TEACHER || eventId == null || eventId.isBlank())
            throw new ResourceNotFoundException("Trial lesson not found");
        var rows = jdbc.query("""
                SELECT class_id, guest_user_id FROM trial_lesson_invitations
                WHERE teacher_id = ? AND event_id = ?
                """, (rs, i) -> new Object[] {
                        rs.getObject("class_id", UUID.class), rs.getObject("guest_user_id", UUID.class)},
                teacher.id(), eventId);
        if (rows.isEmpty()) throw new ResourceNotFoundException("Trial lesson not found");
        UUID classId = (UUID) rows.get(0)[0];
        UUID guestId = (UUID) rows.get(0)[1];
        User guest = guestId == null ? null : users.findById(guestId)
                .filter(User::isTrialGuest)
                .filter(user -> user.getTeacher() != null && teacher.id().equals(user.getTeacher().getId()))
                .orElse(null);
        return new Trial(classId, guest);
    }

    private String boardFor(Integer grade) {
        if (grade == null) return null;
        List<SkillBoardService.BoardSummary> matches = boards.list().stream()
                .filter(board -> board.grade() == grade).toList();
        // Same rule as the review: two programs for one grade are ambiguous.
        return matches.size() == 1 ? matches.get(0).id() : null;
    }

    @Transactional(readOnly = true)
    public Report report(AuthenticatedUser teacher, String eventId) {
        Trial trial = trial(teacher, eventId);
        if (trial.guest() == null) return Report.noGuest();
        User guest = trial.guest();
        String boardId = boardFor(guest.getGrade());
        boolean ended = classes.findById(trial.classId())
                .map(room -> room.getStatus() == OnlineClassStatus.ENDED).orElse(false);
        String review = "NOT_ENDED";
        int observations = 0;
        if (ended) {
            var pupil = jdbc.query("""
                    SELECT state, observations FROM post_lesson_skill_review_students
                    WHERE class_id = ? AND student_id = ?
                    """, (rs, i) -> new Object[] {rs.getString("state"), rs.getInt("observations")},
                    trial.classId(), guest.getId());
            if (!pupil.isEmpty()) {
                review = (String) pupil.get(0)[0];
                observations = (Integer) pupil.get(0)[1];
            } else {
                List<String> job = jdbc.query(
                        "SELECT state FROM post_lesson_skill_review_jobs WHERE class_id = ?",
                        (rs, i) -> rs.getString("state"), trial.classId());
                // A finished job without this pupil's row skipped the guest.
                review = job.isEmpty() || !List.of("QUEUED", "RUNNING").contains(job.get(0))
                        ? "NO_EVIDENCE" : "QUEUED";
            }
        }
        return new Report(true, guest.getFullName(), guest.getGrade(), boardId, review, observations);
    }

    /** Sets or corrects the guest's grade and reviews an ended trial again for that map. */
    @Transactional
    public Report changeGrade(AuthenticatedUser teacher, String eventId, int grade) {
        Trial trial = trial(teacher, eventId);
        if (trial.guest() == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The guest has not joined this trial yet");
        User guest = trial.guest();
        boolean changed = guest.getGrade() == null || guest.getGrade() != grade;
        guest.changeTrialGrade(grade);
        users.saveAndFlush(guest);
        boolean ended = classes.findById(trial.classId())
                .map(room -> room.getStatus() == OnlineClassStatus.ENDED).orElse(false);
        if (changed && ended && boardFor(grade) != null) reviews.requeuePupil(trial.classId(), guest.getId());
        return report(teacher, eventId);
    }

    /** The same revocable parent link as for regular pupils, for the guest's grade map. */
    @Transactional
    public SkillProgressShareService.ShareToken parentShare(AuthenticatedUser teacher, String eventId) {
        Trial trial = trial(teacher, eventId);
        if (trial.guest() == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The guest has not joined this trial yet");
        String boardId = boardFor(trial.guest().getGrade());
        if (boardId == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Set the guest's grade first");
        return shares.enable(boardId, trial.guest().getId(), teacher);
    }
}
