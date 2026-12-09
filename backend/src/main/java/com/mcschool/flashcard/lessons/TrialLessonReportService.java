package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.liveclasses.OnlineClass;
import com.mcschool.flashcard.liveclasses.OnlineClassStatus;
import com.mcschool.flashcard.liveclasses.OnlineClassRepository;
import com.mcschool.flashcard.skills.SkillBoardService;
import com.mcschool.flashcard.skills.SkillProgressShareService;
import com.mcschool.flashcard.skills.SkillMasteryService;
import com.mcschool.flashcard.skills.SkillEvidenceService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import java.util.Objects;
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
    private final SkillMasteryService mastery;
    private final SkillEvidenceService evidence;

    public TrialLessonReportService(JdbcTemplate jdbc, UserRepository users, OnlineClassRepository classes,
                                    SkillBoardService boards, SkillProgressShareService shares,
                                    PostLessonSkillReviewService reviews, SkillMasteryService mastery,
                                    SkillEvidenceService evidence) {
        this.jdbc = jdbc;
        this.users = users;
        this.classes = classes;
        this.boards = boards;
        this.shares = shares;
        this.reviews = reviews;
        this.mastery = mastery;
        this.evidence = evidence;
    }

    /**
     * review: NOT_ENDED, QUEUED (waiting or running), RECORDED, NO_EVIDENCE,
     * NO_BOARD or ERROR. observations counts skills seen in the lesson.
     */
    public record Report(boolean guestJoined, String guestName, Integer grade, String boardId,
                         String review, int observations, boolean manualAvailable,
                         boolean manualDiagnostic, UUID guestId) {
        static Report noGuest(boolean manualAvailable) {
            return new Report(false, null, null, null, "NOT_ENDED", 0, manualAvailable, false, null);
        }
    }

    public record ManualSkill(String skillId, String title, String de, Integer mastery) {}
    public record ManualSkills(String boardId, List<ManualSkill> skills) {}

    private record Trial(UUID classId, User guest, boolean guestAssigned, boolean manualDiagnostic) {}

    private Trial trial(AuthenticatedUser teacher, String eventId) {
        return trial(teacher, eventId, false);
    }

    private Trial trial(AuthenticatedUser teacher, String eventId, boolean lock) {
        if (teacher == null || teacher.role() != Role.TEACHER || eventId == null || eventId.isBlank())
            throw new ResourceNotFoundException("Trial lesson not found");
        var rows = jdbc.query("""
                SELECT class_id, guest_user_id, manual_guest_user_id FROM trial_lesson_invitations
                WHERE teacher_id = ? AND event_id = ?
                """ + (lock ? " FOR UPDATE" : ""), (rs, i) -> new Object[] {
                        rs.getObject("class_id", UUID.class), rs.getObject("guest_user_id", UUID.class),
                        rs.getObject("manual_guest_user_id", UUID.class)},
                teacher.id(), eventId);
        if (rows.isEmpty()) throw new ResourceNotFoundException("Trial lesson not found");
        UUID classId = (UUID) rows.get(0)[0];
        UUID joinedGuestId = (UUID) rows.get(0)[1];
        UUID manualGuestId = (UUID) rows.get(0)[2];
        UUID guestId = joinedGuestId != null ? joinedGuestId : manualGuestId;
        User guest = guestId == null ? null : users.findById(guestId)
                .filter(User::isTrialGuest)
                .filter(user -> user.getTeacher() != null && teacher.id().equals(user.getTeacher().getId()))
                .filter(user -> !user.isArchived() && user.getStatus() == UserStatus.ACTIVE)
                .orElse(null);
        return new Trial(classId, guest, guestId != null, manualGuestId != null);
    }

    private OnlineClass room(AuthenticatedUser teacher, String eventId, Trial trial) {
        return classes.findById(trial.classId())
                .filter(candidate -> candidate.getTeacher().getId().equals(teacher.id())
                        && candidate.getEventId().equals(eventId))
                .orElseThrow(() -> new ResourceNotFoundException("Trial classroom not found"));
    }

    private boolean manualRoom(OnlineClass room) {
        return room.getStatus() == OnlineClassStatus.ENDED && room.isTeacherOnly();
    }

    private String manualSource(Trial trial) { return "trial-manual:" + trial.classId(); }

    private int manualObservations(Trial trial, String boardId) {
        if (boardId == null) return 0;
        Integer count = jdbc.queryForObject("""
                SELECT count(DISTINCT skill_id) FROM student_skill_evidence
                WHERE student_id=? AND board_id=? AND source_type='TEACHER_OBSERVATION'
                  AND source_ref=? AND mastery_after IS NOT NULL
                """, Integer.class, trial.guest().getId(), boardId, manualSource(trial));
        return count == null ? 0 : count;
    }

    private Trial requireManual(AuthenticatedUser teacher, String eventId, boolean lock) {
        Trial trial = trial(teacher, eventId, lock);
        if (trial.guest() == null || !trial.manualDiagnostic() || !manualRoom(room(teacher, eventId, trial)))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No manual diagnostic for this trial");
        return trial;
    }

    /**
     * Create an isolated guest profile for an ended trial after a technical failure.
     * A separate diagnostic association keeps the real invitation claim untouched.
     * Do not promote/reopen the room, bind the timetable, create a participant,
     * issue a classroom JWT, or queue the automatic pupil-evidence analyzer.
     */
    @Transactional
    public Report createManual(AuthenticatedUser teacher, String eventId, String name, int grade) {
        if (name == null || name.trim().length() < 2 || name.trim().length() > 80
                || name.chars().anyMatch(Character::isISOControl) || grade < 1 || grade > 13)
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Enter a name and a valid grade");
        Trial trial = trial(teacher, eventId, true);
        if (!manualRoom(room(teacher, eventId, trial)))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Manual diagnostics require an ended trial without a classroom pupil");
        if (trial.guestAssigned()) {
            if (trial.manualDiagnostic() && trial.guest() != null && trial.guest().getFullName().equals(name.trim())
                    && Objects.equals(trial.guest().getGrade(), grade))
                return report(teacher, eventId);
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A guest is already assigned to this trial");
        }
        if (boardFor(grade) == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No unique skill map for this grade");
        User owner = users.findById(teacher.id())
                .filter(user -> user.getRole() == Role.TEACHER && !user.isArchived()
                        && user.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException("Teacher unavailable"));
        User guest = User.trialGuest(name.trim(), owner);
        guest.changeTrialGrade(grade);
        guest = users.saveAndFlush(guest);
        int updated = jdbc.update("""
                UPDATE trial_lesson_invitations
                SET manual_guest_user_id=?
                WHERE teacher_id=? AND event_id=? AND class_id=? AND guest_user_id IS NULL
                  AND manual_guest_user_id IS NULL
                """, guest.getId(), teacher.id(), eventId, trial.classId());
        if (updated != 1)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Trial changed; reload the report");
        return report(teacher, eventId);
    }

    @Transactional(readOnly = true)
    public ManualSkills manualSkills(AuthenticatedUser teacher, String eventId) {
        Trial trial = requireManual(teacher, eventId, false);
        String boardId = boardFor(trial.guest().getGrade());
        if (boardId == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "No unique skill map for this grade");
        var values = mastery.get(boardId, trial.guest().getId(), teacher).mastery();
        var skills = boards.get(boardId).data().nodes().stream()
                .filter(node -> "skill".equals(node.kind()) && !node.archived())
                .map(node -> new ManualSkill(node.id(), node.title(), node.de(), values.get(node.id())))
                .toList();
        return new ManualSkills(boardId, skills);
    }

    @Transactional
    public Report saveManualSkill(AuthenticatedUser teacher, String eventId, String boardId,
                                  String skillId, int score, String explanation, String observationKey) {
        Trial trial = requireManual(teacher, eventId, true);
        String currentBoard = boardFor(trial.guest().getGrade());
        if (currentBoard == null || !currentBoard.equals(boardId))
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The skill map changed; reload");
        OnlineClass room = room(teacher, eventId, trial);
        evidence.record(boardId, trial.guest().getId(), new SkillEvidenceService.Observation(
                skillId, "TEACHER_OBSERVATION", manualSource(trial), "UNKNOWN", explanation,
                null, room.getScheduledStartAt(), score, null, null, observationKey), teacher);
        return report(teacher, eventId);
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
        OnlineClass room = room(teacher, eventId, trial);
        boolean manual = trial.manualDiagnostic();
        if (trial.guest() == null) return Report.noGuest(manualRoom(room) && !trial.guestAssigned());
        User guest = trial.guest();
        String boardId = boardFor(guest.getGrade());
        if (manual) {
            int observations = manualObservations(trial, boardId);
            return new Report(false, guest.getFullName(), guest.getGrade(), boardId,
                    boardId == null ? "NO_BOARD" : observations > 0 ? "RECORDED" : "NO_EVIDENCE",
                    observations, false, true, guest.getId());
        }
        boolean ended = room.getStatus() == OnlineClassStatus.ENDED;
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
        return new Report(true, guest.getFullName(), guest.getGrade(), boardId, review, observations,
                false, false, guest.getId());
    }

    /** Sets or corrects the guest's grade and reviews an ended trial again for that map. */
    @Transactional
    public Report changeGrade(AuthenticatedUser teacher, String eventId, int grade) {
        Trial trial = trial(teacher, eventId, true);
        if (trial.guest() == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The guest has not joined this trial yet");
        User guest = trial.guest();
        boolean changed = guest.getGrade() == null || guest.getGrade() != grade;
        OnlineClass room = room(teacher, eventId, trial);
        boolean manual = trial.manualDiagnostic();
        if (manual && changed) {
            String previousBoard = boardFor(guest.getGrade());
            if (manualObservations(trial, previousBoard) > 0)
                throw new ResponseStatusException(HttpStatus.CONFLICT, "A manual diagnostic already has assessments; correct them before changing the grade");
            if (boardFor(grade) == null)
                throw new ResponseStatusException(HttpStatus.CONFLICT, "No unique skill map for this grade");
            if (previousBoard != null) shares.revoke(previousBoard, guest.getId(), teacher);
        }
        guest.changeTrialGrade(grade);
        users.saveAndFlush(guest);
        boolean ended = room.getStatus() == OnlineClassStatus.ENDED;
        if (!manual && changed && ended && boardFor(grade) != null) reviews.requeuePupil(trial.classId(), guest.getId());
        return report(teacher, eventId);
    }

    /** The same revocable parent link as for regular pupils, for the guest's grade map. */
    @Transactional
    public SkillProgressShareService.ShareToken parentShare(AuthenticatedUser teacher, String eventId) {
        Trial trial = trial(teacher, eventId, true);
        String boardId = shareBoard(teacher, eventId, trial);
        return shares.enable(boardId, trial.guest().getId(), teacher);
    }

    private String shareBoard(AuthenticatedUser teacher, String eventId, Trial trial) {
        if (trial.guest() == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "The guest has not joined this trial yet");
        room(teacher, eventId, trial);
        String boardId = boardFor(trial.guest().getGrade());
        if (boardId == null)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Set the guest's grade first");
        if (trial.manualDiagnostic() && manualObservations(trial, boardId) == 0)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Save at least one manual assessment first");
        return boardId;
    }

    @Transactional(readOnly = true)
    public String parentLink(AuthenticatedUser teacher, String eventId) {
        Trial trial = trial(teacher, eventId);
        String boardId = shareBoard(teacher, eventId, trial);
        return "/#skillProgress=" + shares.existing(boardId, trial.guest().getId(), teacher).token();
    }

    @Transactional
    public void revokeParentLink(AuthenticatedUser teacher, String eventId) {
        Trial trial = trial(teacher, eventId, true);
        String boardId = shareBoard(teacher, eventId, trial);
        shares.revoke(boardId, trial.guest().getId(), teacher);
    }
}
