package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.groups.*;
import com.mcschool.flashcard.lessons.dto.GroupLessonResponse;
import com.mcschool.flashcard.liveclasses.OnlineClass;
import com.mcschool.flashcard.users.*;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.server.ResponseStatusException;

class PersonalLessonWorkbookServiceTest {
    private final PersonalLessonWorkbookRepository repository = mock(PersonalLessonWorkbookRepository.class);
    private final GoogleCalendarLessonService lessons = mock(GoogleCalendarLessonService.class);
    private final UserRepository users = mock(UserRepository.class);
    private final StudentGroupRepository groups = mock(StudentGroupRepository.class);
    private final StudentGroupMemberRepository members = mock(StudentGroupMemberRepository.class);
    private final LessonPreparationService preparations = mock(LessonPreparationService.class);
    private final PersonalLessonWorkbookService service = new PersonalLessonWorkbookService(repository, lessons, users, groups, members, preparations);
    private User teacher;
    private User student;
    private AuthenticatedUser caller;

    @BeforeEach
    void setup() {
        teacher = User.activeTeacher("Nick", "nick@test.local", "nick", "unused");
        ReflectionTestUtils.setField(teacher, "id", PersonalLessonWorkbookService.PILOT_TEACHER_ID);
        student = User.managedStudent("Student", teacher);
        caller = new AuthenticatedUser(teacher.getId(), null, Role.TEACHER);
        when(users.existsByIdAndRoleAndStatusAndArchivedFalse(teacher.getId(), Role.TEACHER, UserStatus.ACTIVE)).thenReturn(true);
        when(users.findById(student.getId())).thenReturn(Optional.of(student));
        when(users.existsByIdAndTeacherIdAndRoleAndStatusAndArchivedFalse(
                student.getId(), teacher.getId(), Role.STUDENT, UserStatus.ACTIVE)).thenReturn(true);
        when(lessons.listGroupLessons(caller)).thenReturn(List.of(lesson(null, student.getId())));
    }

    private GroupLessonResponse lesson(UUID groupId, UUID studentId) {
        return new GroupLessonResponse("event", "event", groupId, null, studentId, null,
                List.of(), "Math", Instant.now(), Instant.now().plusSeconds(3600), null, null);
    }

    private byte[] pdf() throws Exception {
        try (var document = new PDDocument(); var out = new ByteArrayOutputStream()) {
            document.addPage(new PDPage());
            document.save(out);
            return out.toByteArray();
        }
    }

    @Test
    void pilotRequiresExactActiveTeacherAccount() {
        var other = new AuthenticatedUser(UUID.randomUUID(), null, Role.TEACHER);
        assertThat(service.list(other, "event")).isEqualTo(new PersonalLessonWorkbookService.PersonalWorkbooksResponse(false, List.of()));
        assertThat(service.enabled(new AuthenticatedUser(teacher.getId(), null, Role.ADMIN))).isFalse();
        assertThat(service.enabled(new AuthenticatedUser(teacher.getId(), null, Role.STUDENT))).isFalse();
        assertThatThrownBy(() -> service.upload(other, "event", student.getId(), "file.pdf", new byte[0]))
                .isInstanceOf(ResourceNotFoundException.class);
        when(users.existsByIdAndRoleAndStatusAndArchivedFalse(teacher.getId(), Role.TEACHER, UserStatus.ACTIVE)).thenReturn(false);
        assertThat(service.enabled(caller)).isFalse();
        verifyNoInteractions(repository, lessons, preparations);
    }

    @Test
    void ordinaryActiveTeacherHasOwnPersonalWorksheetWorkflow() {
        UUID otherId = UUID.randomUUID();
        when(users.existsByIdAndRoleAndStatusAndArchivedFalse(otherId,Role.TEACHER,UserStatus.ACTIVE)).thenReturn(true);
        assertThat(service.enabled(new AuthenticatedUser(otherId,null,Role.TEACHER))).isTrue();
        assertThat(service.enabled(new AuthenticatedUser(otherId,null,Role.STUDENT))).isFalse();
        verifyNoInteractions(repository,lessons,preparations);
    }

    @Test
    void listUsesOnlyCurrentOwnActiveGroupStudentsAndMetadata() {
        StudentGroup group = StudentGroup.create(teacher, "Group");
        User inactive = User.managedStudent("Inactive", teacher);
        ReflectionTestUtils.setField(inactive, "status", UserStatus.INACTIVE);
        User foreign = User.managedStudent("Other", User.activeTeacher("Other", "other@test.local", "other", "unused"));
        when(lessons.listGroupLessons(caller)).thenReturn(List.of(lesson(group.getId(), null)));
        when(groups.findByIdAndTeacherId(group.getId(), teacher.getId())).thenReturn(Optional.of(group));
        when(members.findAllByGroupIdOrderByStudentFullNameAsc(group.getId())).thenReturn(List.of(
                StudentGroupMember.create(group, inactive), StudentGroupMember.create(group, foreign), StudentGroupMember.create(group, student)));
        var metadata = mock(PersonalLessonWorkbookRepository.Metadata.class);
        when(metadata.getStudentId()).thenReturn(student.getId());
        when(metadata.getFilename()).thenReturn("mine.pdf");
        when(metadata.getVersion()).thenReturn(3L);
        when(metadata.getWorkbookSizeBytes()).thenReturn(1234L);
        when(repository.metadata(teacher.getId(), "event")).thenReturn(List.of(metadata));

        var result = service.list(caller, "event");
        assertThat(result.enabled()).isTrue();
        assertThat(result.students()).containsExactly(new PersonalLessonWorkbookService.PersonalWorkbookResponse(
                student.getId(), "Student", true, "mine.pdf", 4L, false, null, 0L, 1234L, 0L));
        verify(repository, never()).findByTeacherIdAndEventIdAndStudentId(any(), any(), any());
    }

    @Test
    void cannotAssignToDifferentStudentOrMissingEvent() throws Exception {
        byte[] bytes = pdf();
        assertThatThrownBy(() -> service.upload(caller, "event", UUID.randomUUID(), "personal.pdf", bytes))
                .isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.upload(caller, "missing", student.getId(), "personal.pdf", bytes))
                .isInstanceOf(ResourceNotFoundException.class);
        verifyNoInteractions(repository, preparations);
    }

    @Test
    void uploadsOnlyToTargetStudentAndSanitizesFilename() throws Exception {
        byte[] bytes = pdf();
        when(repository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        var response = service.upload(caller, "event", student.getId(), "C:\\fakepath\\mine.pdf\r\n", bytes);
        assertThat(response.studentId()).isEqualTo(student.getId());
        assertThat(response.filename()).isEqualTo("mine.pdf");
        assertThat(response.version()).isEqualTo(1L);
        assertThat(response.workbookSizeBytes()).isEqualTo(bytes.length);
        assertThat(response.answersSizeBytes()).isZero();
        var captured = org.mockito.ArgumentCaptor.forClass(PersonalLessonWorkbook.class);
        verify(repository).saveAndFlush(captured.capture());
        assertThat(captured.getValue().getTeacherId()).isEqualTo(teacher.getId());
        assertThat(captured.getValue().getWorkbookPdf()).isEqualTo(bytes);
        verify(preparations).getOrCreate(caller, "event");
    }

    @Test
    void identicalRetryDoesNotBumpVersionOrRewritePdf() throws Exception {
        byte[] bytes = pdf();
        var existing = PersonalLessonWorkbook.create(teacher.getId(), "event", student.getId());
        existing.attach("mine.pdf", bytes);
        ReflectionTestUtils.setField(existing, "version", 8L);
        when(repository.findByTeacherIdAndEventIdAndStudentId(teacher.getId(), "event", student.getId()))
                .thenReturn(Optional.of(existing));
        assertThat(service.upload(caller, "event", student.getId(), "mine.pdf", bytes).version()).isEqualTo(9L);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void shorteningPrivatePdfTrimsOnlyThatPupilsEmptyTail() throws Exception {
        byte[] old = pages(20, "old"), replacement = pages(10, "new");
        var existing = PersonalLessonWorkbook.create(teacher.getId(), "event", student.getId());
        existing.attach("old.pdf", old);
        ReflectionTestUtils.setField(existing, "version", 1L);
        when(repository.findByTeacherIdAndEventIdAndStudentId(teacher.getId(), "event", student.getId()))
                .thenReturn(Optional.of(existing));
        when(repository.saveAndFlush(any())).thenAnswer(invocation -> invocation.getArgument(0));
        service.upload(caller, "event", student.getId(), "new.pdf", replacement);
        verify(repository).trimEmptyAnnotationTail(teacher.getId(), "event",
                "personal-workbook-" + student.getId(), 10);
        assertThat(existing.getWorkbookPdf()).isEqualTo(replacement);
    }

    @Test
    void explicitRepairUsesActualPdfCountAndRejectsStaleVersion() throws Exception {
        var existing = PersonalLessonWorkbook.create(teacher.getId(), "event", student.getId());
        existing.attach("mine.pdf", pages(10, "current"));
        ReflectionTestUtils.setField(existing, "version", 2L);
        when(repository.findByTeacherIdAndEventIdAndStudentId(teacher.getId(), "event", student.getId()))
                .thenReturn(Optional.of(existing));
        when(repository.trimEmptyAnnotationTail(teacher.getId(), "event", "personal-workbook-" + student.getId(), 10))
                .thenReturn(5);
        assertThatThrownBy(() -> service.trimEmptyTail(caller, "event", student.getId(), 2L))
                .isInstanceOf(com.mcschool.flashcard.common.ConflictException.class);
        verify(repository, never()).trimEmptyAnnotationTail(any(), any(), any(), anyInt());
        assertThat(service.trimEmptyTail(caller, "event", student.getId(), 3L))
                .isEqualTo(new PersonalLessonWorkbookService.EmptyTailRepair(3L, 10, 5));
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void corruptEmptyAndOversizedUploadsNeverOverwrite() {
        for (byte[] invalid : List.of(new byte[0], "%PDF-corrupted".getBytes(), new byte[25 * 1024 * 1024 + 1])) {
            assertThatThrownBy(() -> service.upload(caller, "event", student.getId(), "bad.pdf", invalid))
                    .isInstanceOf(ResponseStatusException.class);
        }
        verifyNoInteractions(repository, preparations);
    }

    @Test
    void classroomVersionProbeDoesNotLoadPdfAndRevokedOwnershipDeniesBothReads() {
        OnlineClass room = OnlineClass.forStudent(teacher, "event", "event", "Math", Instant.now(), Instant.now().plusSeconds(3600), student);
        when(repository.workbookVersion(teacher.getId(), "event", student.getId())).thenReturn(Optional.of(4L));
        assertThat(service.workbookVersionForClass(room, student.getId())).isEqualTo(5L);
        verify(repository, never()).findByTeacherIdAndEventIdAndStudentId(any(), any(), any());
        // The cached User still looks owned and active, but the current database predicate denies access.
        when(users.existsByIdAndTeacherIdAndRoleAndStatusAndArchivedFalse(
                student.getId(), teacher.getId(), Role.STUDENT, UserStatus.ACTIVE)).thenReturn(false);
        assertThatThrownBy(() -> service.workbookForClass(room, student.getId())).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.workbookVersionForClass(room, student.getId())).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void teacherPreparationListJoinsAnswerMetadataWithoutLoadingAnyAnswerPdf() {
        var answerRepository = mock(PersonalLessonAnswersRepository.class);
        service.setAnswersRepository(answerRepository);
        var metadata = mock(PersonalLessonAnswersRepository.Metadata.class);
        when(metadata.getStudentId()).thenReturn(student.getId());
        when(metadata.getFilename()).thenReturn("private-solutions.pdf");
        when(metadata.getVersion()).thenReturn(2L);
        when(metadata.getAnswersSizeBytes()).thenReturn(5678L);
        when(answerRepository.metadata(teacher.getId(), "event")).thenReturn(List.of(metadata));
        var row = service.list(caller, "event").students().get(0);
        assertThat(row.hasWorkbook()).isFalse();
        assertThat(row.hasAnswers()).isTrue();
        assertThat(row.answersFilename()).isEqualTo("private-solutions.pdf");
        assertThat(row.answersVersion()).isEqualTo(3L);
        assertThat(row.workbookSizeBytes()).isZero();
        assertThat(row.answersSizeBytes()).isEqualTo(5678L);
        verify(answerRepository, never()).findByTeacherIdAndEventIdAndStudentId(any(), any(), any());
    }

    private static byte[] pages(int count, String marker) throws Exception {
        try (var document = new PDDocument(); var out = new ByteArrayOutputStream()) {
            for (int i = 0; i < count; i++) document.addPage(new PDPage());
            document.getDocumentInformation().setTitle(marker);
            document.save(out);
            return out.toByteArray();
        }
    }

    @Test
    void approvedDraftAddsPagesAndPreservesOldSharedAndPrivateWorkbooks() throws Exception {
        byte[] shared = pages(2, "Old shared material");
        byte[] newGraph = pages(6, "New graph tasks");
        UUID draftId = UUID.randomUUID();

        var first = PersonalWorkbookDraftService.addPages(null, shared, newGraph, draftId);
        assertThat(first.combined()).isTrue();
        assertThat(first.pages()).isEqualTo(8);
        try (var pdf = org.apache.pdfbox.Loader.loadPDF(first.bytes())) {
            assertThat(pdf.getNumberOfPages()).isEqualTo(8);
            assertThat(pdf.getDocumentInformation().getCustomMetadataValue("MindcraftiAppendedDraftIds"))
                    .contains(draftId.toString());
        }
        // The exact originals remain unchanged, and a repeat never appends again.
        try (var old = org.apache.pdfbox.Loader.loadPDF(shared);
             var graph = org.apache.pdfbox.Loader.loadPDF(newGraph)) {
            assertThat(old.getNumberOfPages()).isEqualTo(2);
            assertThat(graph.getNumberOfPages()).isEqualTo(6);
        }
        var replay = PersonalWorkbookDraftService.addPages(first.bytes(), shared, newGraph, draftId);
        assertThat(replay.bytes()).isSameAs(first.bytes());
        assertThat(replay.pages()).isEqualTo(8);
    }

    @Test
    void repairOldReplacementByInheritingSharedPagesWithoutDuplicatingGraphDraft() throws Exception {
        byte[] shared = pages(3, "Old worksheet");
        byte[] publishedStandalone = pages(6, "Already published graphs");
        UUID graphDraft = UUID.randomUUID();
        var recovered = PersonalWorkbookDraftService.addPages(publishedStandalone, shared, publishedStandalone, graphDraft);
        assertThat(recovered.pages()).isEqualTo(9);
        assertThat(recovered.combined()).isTrue();
        var second = PersonalWorkbookDraftService.addPages(recovered.bytes(), shared, publishedStandalone, graphDraft);
        assertThat(second.pages()).isEqualTo(9);
        assertThat(second.bytes()).isSameAs(recovered.bytes());
        var fresh = PersonalWorkbookDraftService.addPages(recovered.bytes(), shared, pages(2, "Next lesson"),
                UUID.randomUUID());
        assertThat(fresh.pages()).isEqualTo(11);
        assertThat(fresh.combined()).isTrue();
    }

    @Test
    void explicitReplaceKeepsOnlyApprovedDraftWhileAppendPreservesExistingPages() throws Exception {
        byte[] previous = pages(10, "Previous");
        byte[] shared = pages(5, "Shared");
        byte[] draft = pages(10, "Final approved 20 exercises");
        UUID draftId = UUID.randomUUID();
        var replacement = PersonalWorkbookDraftService.assemble(PersonalWorkbookDraftService.PublicationMode.REPLACE,
                previous, shared, draft, draftId);
        assertThat(replacement.pages()).isEqualTo(10);
        assertThat(replacement.combined()).isFalse();
        assertThat(replacement.bytes()).isEqualTo(draft);
        var appended = PersonalWorkbookDraftService.assemble(PersonalWorkbookDraftService.PublicationMode.APPEND,
                previous, shared, draft, draftId);
        assertThat(appended.pages()).isEqualTo(20);
        assertThat(appended.combined()).isTrue();
        var firstReplacement = PersonalWorkbookDraftService.assemble(PersonalWorkbookDraftService.PublicationMode.REPLACE,
                null, shared, draft, draftId);
        assertThat(firstReplacement.pages()).isEqualTo(10);
        assertThat(firstReplacement.bytes()).isEqualTo(draft);
        var firstAppend = PersonalWorkbookDraftService.assemble(PersonalWorkbookDraftService.PublicationMode.APPEND,
                null, shared, draft, draftId);
        assertThat(firstAppend.pages()).isEqualTo(15);
        var duplicate = PersonalWorkbookDraftService.assemble(PersonalWorkbookDraftService.PublicationMode.APPEND,
                draft, shared, draft, draftId);
        assertThat(duplicate.pages()).isEqualTo(10);
        assertThat(duplicate.bytes()).isEqualTo(draft);
    }

    @Test
    void explicitPublicationRejectsStaleVersionWithoutOverwritingPdf() throws Exception {
        byte[] previous = pages(10, "Current version");
        var existing = PersonalLessonWorkbook.create(teacher.getId(), "event", student.getId());
        existing.attach("old.pdf", previous);
        ReflectionTestUtils.setField(existing, "version", 2L);
        when(repository.lockForPublication(teacher.getId(), "event", student.getId())).thenReturn(Optional.of(existing));
        when(repository.findByTeacherIdAndEventIdAndStudentId(teacher.getId(), "event", student.getId())).thenReturn(Optional.of(existing));
        assertThatThrownBy(() -> service.lockPublicationVersion(caller, "event", student.getId(), 2L))
                .isInstanceOf(com.mcschool.flashcard.common.ConflictException.class);
        assertThat(service.lockPublicationVersion(caller, "event", student.getId(), 3L)).isEqualTo(3L);
        assertThatThrownBy(() -> service.upload(caller, "event", student.getId(), "new.pdf", pages(6, "New"), 2L))
                .isInstanceOf(com.mcschool.flashcard.common.ConflictException.class);
        assertThat(existing.getWorkbookPdf()).isEqualTo(previous);
        verify(repository, never()).saveAndFlush(any());
    }

    @Test
    void additivePdfFailsClosedWithoutMutatingExistingBytes() throws Exception {
        byte[] previous = pages(1, "Protected original");
        byte[] original = previous.clone();
        assertThatThrownBy(() -> PersonalWorkbookDraftService.addPages(previous, null,
                "%PDF-corrupted".getBytes(java.nio.charset.StandardCharsets.UTF_8), UUID.randomUUID()))
                .isInstanceOf(ResponseStatusException.class);
        assertThat(previous).isEqualTo(original);
    }
}
