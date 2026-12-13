package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.homeworks.HomeworkRepository;
import com.mcschool.flashcard.users.User;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Comparator;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * How much PDF homework each pupil of a lesson handed in since the previous
 * lesson of the same group or pupil. Counted from the database on every
 * request: no model is involved and nothing is stored, so the numbers are
 * current for every teacher at any time.
 */
@Service
public class LessonHomeworkStatsService {
    private static final ZoneId SCHOOL_ZONE = ZoneId.of("Europe/Berlin");

    private final LessonHistoryRepository history;
    private final LessonParticipantsService participants;
    private final HomeworkRepository homeworks;
    private final Clock clock;

    @org.springframework.beans.factory.annotation.Autowired
    public LessonHomeworkStatsService(LessonHistoryRepository history, LessonParticipantsService participants,
                                      HomeworkRepository homeworks) {
        this(history, participants, homeworks, Clock.systemUTC());
    }

    LessonHomeworkStatsService(LessonHistoryRepository history, LessonParticipantsService participants,
                               HomeworkRepository homeworks, Clock clock) {
        this.history = history;
        this.participants = participants;
        this.homeworks = homeworks;
        this.clock = clock;
    }

    public record StudentStats(UUID studentId, String studentName, int assigned, int submitted, int pending) {}

    /** {@code sincePreviousLesson} is false when the window is the last seven days instead. */
    public record Stats(LocalDate from, LocalDate to, boolean sincePreviousLesson, List<StudentStats> students) {}

    @Transactional(readOnly = true)
    public Stats forLesson(AuthenticatedUser teacher, String eventId) {
        LessonHistoryEntry lesson = history.findByTeacherIdAndEventId(teacher.id(), eventId)
                .filter(entry -> entry.getDeletedAt() == null)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson not found"));
        Instant startsAt = lesson.getStartsAt();
        LessonHistoryEntry previous = history.findAllByTeacherIdAndDeletedAtIsNullOrderByStartsAtAsc(teacher.id()).stream()
                .filter(entry -> entry.getStartsAt() != null && entry.getStartsAt().isBefore(startsAt))
                .filter(entry -> sameTarget(lesson, entry))
                .max(Comparator.comparing(LessonHistoryEntry::getStartsAt))
                .orElse(null);
        boolean sincePrevious = previous != null && previous.getEndsAt() != null;
        LocalDate lessonDay = startsAt.atZone(SCHOOL_ZONE).toLocalDate();
        LocalDate from = sincePrevious ? previous.getEndsAt().atZone(SCHOOL_ZONE).toLocalDate() : lessonDay.minusDays(6);
        Instant now = clock.instant();
        LocalDate today = now.atZone(SCHOOL_ZONE).toLocalDate();
        // Homework dated after today is not due yet and is not counted as missing.
        LocalDate to = lessonDay.isAfter(today) ? today : lessonDay;
        // A finished lesson keeps the numbers the teacher saw when it began.
        Instant submittedBefore = startsAt.isAfter(now) ? now.plusSeconds(1) : startsAt;

        List<StudentStats> students = participants.students(teacher.id(), eventId).stream().map(student -> stats(student, from, to, submittedBefore)).toList();
        return new Stats(from, to, sincePrevious, students);
    }

    private StudentStats stats(User student, LocalDate from, LocalDate to, Instant submittedBefore) {
        List<HomeworkRepository.WorksheetDay> days = to.isBefore(from) ? List.of() : homeworks.worksheetDays(student.getId(), from, to);
        int submitted = (int) days.stream()
                .filter(day -> day.getSubmittedAt() != null && day.getSubmittedAt().isBefore(submittedBefore)).count();
        return new StudentStats(student.getId(), student.getFullName(), days.size(), submitted, days.size() - submitted);
    }

    private static boolean sameTarget(LessonHistoryEntry a, LessonHistoryEntry b) {
        if (a.getGroupId() != null) return a.getGroupId().equals(b.getGroupId());
        return a.getStudentId() != null && a.getStudentId().equals(b.getStudentId());
    }
}
