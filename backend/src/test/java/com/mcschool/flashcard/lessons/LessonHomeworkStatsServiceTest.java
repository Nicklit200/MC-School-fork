package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.homeworks.HomeworkRepository;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.Test;

class LessonHomeworkStatsServiceTest {
    private final UUID teacherId = UUID.randomUUID(), groupId = UUID.randomUUID(), studentId = UUID.randomUUID();
    private final LessonHistoryRepository history = mock(LessonHistoryRepository.class);
    private final LessonParticipantsService participants = mock(LessonParticipantsService.class);
    private final HomeworkRepository homeworks = mock(HomeworkRepository.class);
    private final AuthenticatedUser teacher = new AuthenticatedUser(teacherId, "t@example.com", Role.TEACHER);

    private LessonHistoryEntry lesson(String eventId, String startsAt, String endsAt, UUID group) {
        LessonHistoryEntry entry = mock(LessonHistoryEntry.class);
        when(entry.getEventId()).thenReturn(eventId);
        when(entry.getStartsAt()).thenReturn(Instant.parse(startsAt));
        when(entry.getEndsAt()).thenReturn(Instant.parse(endsAt));
        when(entry.getGroupId()).thenReturn(group);
        return entry;
    }

    private HomeworkRepository.WorksheetDay day(String date, String submittedAt) {
        HomeworkRepository.WorksheetDay day = mock(HomeworkRepository.WorksheetDay.class);
        when(day.getStartDate()).thenReturn(LocalDate.parse(date));
        when(day.getSubmittedAt()).thenReturn(submittedAt == null ? null : Instant.parse(submittedAt));
        return day;
    }

    private LessonHomeworkStatsService service(String now) {
        User student = mock(User.class);
        when(student.getId()).thenReturn(studentId);
        when(student.getFullName()).thenReturn("Марк");
        when(participants.students(teacherId, "current")).thenReturn(List.of(student));
        return new LessonHomeworkStatsService(history, participants, homeworks, Clock.fixed(Instant.parse(now), ZoneOffset.UTC));
    }

    @Test
    void countsHomeworkSinceThePreviousLessonOfTheSameGroupUpToToday() {
        LessonHistoryEntry current = lesson("current", "2026-12-17T15:00:00Z", "2026-12-17T16:00:00Z", groupId);
        LessonHistoryEntry previous = lesson("previous", "2026-12-10T15:00:00Z", "2026-12-10T16:00:00Z", groupId);
        LessonHistoryEntry other = lesson("other", "2026-12-15T15:00:00Z", "2026-12-15T16:00:00Z", UUID.randomUUID());
        when(history.findByTeacherIdAndEventId(teacherId, "current")).thenReturn(Optional.of(current));
        when(history.findAllByTeacherIdAndDeletedAtIsNullOrderByStartsAtAsc(teacherId)).thenReturn(List.of(previous, other, current));
        List<HomeworkRepository.WorksheetDay> days = List.of(day("2026-12-11", "2026-12-11T18:00:00Z"), day("2026-12-12", null), day("2026-12-13", "2026-12-14T07:00:00Z"));
        when(homeworks.worksheetDays(eq(studentId), eq(LocalDate.parse("2026-12-10")), eq(LocalDate.parse("2026-12-14")))).thenReturn(days);

        LessonHomeworkStatsService.Stats stats = service("2026-12-14T10:00:00Z").forLesson(teacher, "current");

        assertThat(stats.sincePreviousLesson()).isTrue();
        assertThat(stats.from()).isEqualTo(LocalDate.parse("2026-12-10"));
        assertThat(stats.to()).isEqualTo(LocalDate.parse("2026-12-14"));
        assertThat(stats.students()).containsExactly(new LessonHomeworkStatsService.StudentStats(studentId, "Марк", 3, 2, 1));
    }

    @Test
    void aFinishedLessonCountsOnlyWhatWasHandedInBeforeItBeganAndFallsBackToSevenDays() {
        LessonHistoryEntry current = lesson("current", "2026-12-10T15:00:00Z", "2026-12-10T16:00:00Z", groupId);
        when(history.findByTeacherIdAndEventId(teacherId, "current")).thenReturn(Optional.of(current));
        when(history.findAllByTeacherIdAndDeletedAtIsNullOrderByStartsAtAsc(teacherId)).thenReturn(List.of(current));
        List<HomeworkRepository.WorksheetDay> days = List.of(day("2026-12-08", "2026-12-09T10:00:00Z"), day("2026-12-09", "2026-12-11T10:00:00Z"));
        when(homeworks.worksheetDays(any(), eq(LocalDate.parse("2026-12-04")), eq(LocalDate.parse("2026-12-10")))).thenReturn(days);

        LessonHomeworkStatsService.Stats stats = service("2026-12-14T10:00:00Z").forLesson(teacher, "current");

        assertThat(stats.sincePreviousLesson()).isFalse();
        assertThat(stats.students()).containsExactly(new LessonHomeworkStatsService.StudentStats(studentId, "Марк", 2, 1, 1));
    }
}
