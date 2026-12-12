package com.mcschool.flashcard.groups;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.cards.CardRepository;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.groups.dto.GroupMemberTransferRequest;
import com.mcschool.flashcard.homeworks.HomeworkPdfService;
import com.mcschool.flashcard.homeworks.HomeworkRepository;
import com.mcschool.flashcard.lessons.GoogleCalendarLessonBindingRepository;
import com.mcschool.flashcard.lessons.LessonHistoryEntry;
import com.mcschool.flashcard.lessons.LessonHistoryRepository;
import com.mcschool.flashcard.notifications.CardPushNotificationService;
import com.mcschool.flashcard.notifications.NotificationService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.web.server.ResponseStatusException;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

class StudentGroupMemberMoveTest {
    private final UUID teacherId = UUID.randomUUID(), studentId = UUID.randomUUID();
    private final AuthenticatedUser caller = new AuthenticatedUser(teacherId, "teacher@example.test", Role.TEACHER);
    private final User teacher = mock(User.class), student = mock(User.class);
    private final StudentGroup target = StudentGroup.create(teacher, "Group 2");
    private final StudentGroup source = StudentGroup.create(teacher, "Group 1");
    private final StudentGroupRepository groups = mock(StudentGroupRepository.class);
    private final StudentGroupMemberRepository members = mock(StudentGroupMemberRepository.class);
    private final UserRepository users = mock(UserRepository.class);
    private final LessonHistoryRepository history = mock(LessonHistoryRepository.class);
    private final HomeworkRepository homework = mock(HomeworkRepository.class);
    private final CardRepository cards = mock(CardRepository.class);
    private final StudentGroupService service = new StudentGroupService(groups, members, users,
            homework, cards, mock(NotificationService.class), mock(CardPushNotificationService.class),
            mock(HomeworkPdfService.class), null, mock(GoogleCalendarLessonBindingRepository.class), history);
    private final StudentGroupMember oldMembership = mock(StudentGroupMember.class);
    private final Instant joined = Instant.parse("2025-01-01T10:00:00Z");

    @BeforeEach
    void setup() {
        when(teacher.getId()).thenReturn(teacherId);
        when(student.getId()).thenReturn(studentId);
        when(student.getFullName()).thenReturn("Example pupil");
        when(student.getRole()).thenReturn(Role.STUDENT);
        when(student.getStatus()).thenReturn(UserStatus.ACTIVE);
        when(student.getTeacher()).thenReturn(teacher);
        when(users.findForGroupMembershipUpdate(studentId)).thenReturn(Optional.of(student));
        when(groups.findByIdAndTeacherIdAndArchivedAtIsNull(target.getId(), teacherId)).thenReturn(Optional.of(target));
        when(oldMembership.getGroup()).thenReturn(source);
        when(oldMembership.getStudent()).thenReturn(student);
        when(oldMembership.getCreatedAt()).thenReturn(joined);
        when(members.findAllByStudentIdOrderByCreatedAtAsc(studentId)).thenReturn(List.of(oldMembership));
        when(members.findAllByGroupIdOrderByCreatedAtAsc(source.getId())).thenReturn(List.of(oldMembership));
    }

    private GroupMemberTransferRequest request(List<UUID> confirmedSources) {
        return new GroupMemberTransferRequest(List.of(new GroupMemberTransferRequest.Selection(studentId, confirmedSources)));
    }

    @Test
    void movesOnlyConfirmedMembershipAndPreservesLegacyHistory() {
        LessonHistoryEntry old = mock(LessonHistoryEntry.class);
        when(old.getTeacher()).thenReturn(teacher);
        when(old.getGroupId()).thenReturn(source.getId());
        when(old.getEventId()).thenReturn("past-lesson");
        when(old.getStartsAt()).thenReturn(joined.plusSeconds(3600));
        when(history.findAllByGroupIdAndDeletedAtIsNullOrderByStartsAtDesc(source.getId())).thenReturn(List.of(old));
        when(history.findLockedByTeacherIdAndEventId(teacherId, "past-lesson")).thenReturn(Optional.of(old));
        service.moveMembers(caller, target.getId(), request(List.of(source.getId())));
        verify(old).replaceParticipants(List.of(studentId));
        verify(members).deleteAll(List.of(oldMembership));
        ArgumentCaptor<StudentGroupMember> added = ArgumentCaptor.forClass(StudentGroupMember.class);
        verify(members).save(added.capture());
        assertSame(target, added.getValue().getGroup());
        assertSame(student, added.getValue().getStudent());
        verifyNoInteractions(homework, cards);
    }

    @Test
    void staleOrAbsentConfirmationCannotMoveAStudentFromAnotherGroup() {
        assertThrows(ResponseStatusException.class, () -> service.moveMembers(caller, target.getId(), request(List.of())));
        verify(members, never()).deleteAll(any(Iterable.class));
        verify(members, never()).save(any());
        verifyNoInteractions(history);
    }

    @Test
    void addsUngroupedStudentWithoutDeletingAnythingElse() {
        when(members.findAllByStudentIdOrderByCreatedAtAsc(studentId)).thenReturn(List.of());
        service.moveMembers(caller, target.getId(), request(List.of()));
        verify(members).save(any(StudentGroupMember.class));
        verify(members).deleteAll(List.of());
        verifyNoInteractions(history, homework, cards);
    }

    @Test
    void rejectsAnotherTeachersStudentEvenWithConfirmation() {
        User anotherTeacher = mock(User.class);
        when(anotherTeacher.getId()).thenReturn(UUID.randomUUID());
        when(student.getTeacher()).thenReturn(anotherTeacher);
        assertThrows(ResourceNotFoundException.class, () -> service.moveMembers(caller, target.getId(), request(List.of(source.getId()))));
        verify(members, never()).deleteAll(any(Iterable.class));
        verify(members, never()).save(any());
    }

    @Test
    void candidateListIncludesCurrentSourceGroupName() {
        when(groups.findAllByTeacherIdAndArchivedAtIsNullOrderByNameAsc(teacherId)).thenReturn(List.of(source, target));
        when(users.findAllByTeacherIdAndRoleAndArchivedFalseOrderByFullNameAsc(teacherId, Role.STUDENT)).thenReturn(List.of(student));
        var result = service.memberCandidates(caller, target.getId());
        assertEquals(1, result.size());
        assertEquals(studentId, result.get(0).id());
        assertEquals(source.getId(), result.get(0).groups().get(0).id());
        assertEquals("Group 1", result.get(0).groups().get(0).name());
    }
}
