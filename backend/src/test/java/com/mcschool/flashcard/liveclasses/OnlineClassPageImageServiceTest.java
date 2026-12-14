package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.*;
import static org.mockito.Mockito.*;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.lessons.LessonPreparation;
import com.mcschool.flashcard.lessons.LessonPreparationRepository;
import com.mcschool.flashcard.lessons.PersonalLessonWorkbookService;
import java.time.Instant;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.Optional;
import java.util.UUID;
import javax.imageio.ImageIO;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.apache.pdfbox.pdmodel.common.PDRectangle;
import org.junit.jupiter.api.Test;

class OnlineClassPageImageServiceTest {
    private final OnlineClassDocumentService documents = mock(OnlineClassDocumentService.class);
    private final OnlineClassPageImageService service = new OnlineClassPageImageService(documents);
    private final AuthenticatedUser caller = new AuthenticatedUser(UUID.randomUUID(), null, Role.STUDENT);
    private final UUID classId = UUID.randomUUID();

    private static byte[] pdf() throws Exception {
        try (var document = new PDDocument(); var out = new ByteArrayOutputStream()) {
            var first = new PDPage(PDRectangle.A4);
            document.addPage(first);
            try (var ink = new PDPageContentStream(document, first)) {
                ink.addRect(150, 200, 300, 450);
                ink.fill();
            }
            document.addPage(new PDPage(new PDRectangle(842, 595)));
            document.save(out);
            return out.toByteArray();
        }
    }

    @Test
    void ordinaryTeachersAndTheirAdmittedPupilsGetTheServerFallback() throws Exception {
        var teacher = User.activeTeacher("Ordinary teacher", "teacher@test.local", "teacher", "unused");
        var pupil = User.managedStudent("Pupil", teacher);
        var start = Instant.parse("2026-12-14T14:00:00Z");
        var lesson = OnlineClass.forStudent(teacher, "event", "binding", "Math", start,
                start.plusSeconds(3600), pupil);
        assertThat(teacher.getId()).isNotEqualTo(PersonalLessonWorkbookService.PILOT_TEACHER_ID);
        var access = mock(OnlineClassAccessService.class);
        var preparations = mock(LessonPreparationRepository.class);
        var personalWorkbooks = mock(PersonalLessonWorkbookService.class);
        var realDocuments = new OnlineClassDocumentService(access, preparations, personalWorkbooks);
        var renderer = new OnlineClassPageImageService(realDocuments);
        var pupilCaller = new AuthenticatedUser(pupil.getId(), null, Role.STUDENT);
        var teacherCaller = new AuthenticatedUser(teacher.getId(), null, Role.TEACHER);
        when(access.requireAdmitted(pupilCaller, lesson.getId())).thenReturn(lesson);
        when(access.requireAdmitted(teacherCaller, lesson.getId())).thenReturn(lesson);
        var prep = mock(LessonPreparation.class);
        when(prep.hasWorkbook()).thenReturn(true);
        when(prep.getWorkbookVersion()).thenReturn(7L);
        when(prep.getWorkbookPdf()).thenReturn(pdf());
        when(preparations.findByTeacherIdAndEventId(teacher.getId(), "event")).thenReturn(Optional.of(prep));

        assertThat(realDocuments.revision(pupilCaller, lesson.getId(), "board-1").pageImages()).isTrue();
        assertThat(realDocuments.revision(teacherCaller, lesson.getId(), "board-1").pageImages()).isTrue();
        assertThat(renderer.meta(pupilCaller, lesson.getId(), "board-1").orElseThrow().pages()).hasSize(2);
        var png = renderer.image(pupilCaller, lesson.getId(), "board-1", 7L, 0, 600);
        var rendered = ImageIO.read(new ByteArrayInputStream(png));
        assertThat(rendered.getWidth()).isBetween(599, 601);
        assertThat(rendered.getRGB(rendered.getWidth() / 2, rendered.getHeight() / 2) & 0xFFFFFF)
                .isEqualTo(0);
        // Even a cached picture must not bypass admission.
        when(access.requireAdmitted(caller, lesson.getId())).thenThrow(new ResourceNotFoundException("no access"));
        assertThatThrownBy(() -> renderer.image(caller, lesson.getId(), "board-1", 7L, 0, 600))
                .isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void describesPagesAndRendersThemAtTheAskedWidth() throws Exception {
        when(documents.revision(caller, classId, "board-1")).thenReturn(new OnlineClassDocumentService.Revision(7L, true));
        when(documents.workbookAtVersion(caller, classId, "board-1", 7L)).thenReturn(Optional.of(pdf()));
        var meta = service.meta(caller, classId, "board-1").orElseThrow();
        assertThat(meta.version()).isEqualTo(7L);
        assertThat(meta.pages()).hasSize(2);
        assertThat(meta.pages().get(1).width()).isGreaterThan(meta.pages().get(1).height());

        var image = ImageIO.read(new ByteArrayInputStream(service.image(caller, classId, "board-1", 7L, 0, 600)));
        assertThat(image.getWidth()).isBetween(599, 601);
        assertThat(image.getHeight()).isBetween(846, 850);
        // The second request is served from memory, without reading the PDF again.
        service.image(caller, classId, "board-1", 7L, 0, 600);
        verify(documents, times(2)).workbookAtVersion(caller, classId, "board-1", 7L);
    }

    @Test
    void refusesAnotherVersionAWidthOutsideTheListAndAMissingDocument() throws Exception {
        when(documents.revision(caller, classId, null)).thenReturn(new OnlineClassDocumentService.Revision(3L, true));
        when(documents.workbookAtVersion(caller, classId, null, 3L)).thenReturn(Optional.of(pdf()));
        assertThatThrownBy(() -> service.image(caller, classId, null, 2L, 0, 600)).isInstanceOf(ResourceNotFoundException.class);
        assertThatThrownBy(() -> service.image(caller, classId, null, 3L, 0, 5000)).isInstanceOf(IllegalArgumentException.class);
        assertThatThrownBy(() -> service.image(caller, classId, null, 3L, 9, 600)).isInstanceOf(ResourceNotFoundException.class);
        when(documents.revision(caller, classId, "empty")).thenReturn(new OnlineClassDocumentService.Revision(0L, true));
        assertThat(service.meta(caller, classId, "empty")).isEmpty();
        // An unavailable rendering capability must fail closed.
        when(documents.revision(caller, classId, "other")).thenReturn(new OnlineClassDocumentService.Revision(3L, false));
        assertThat(service.meta(caller, classId, "other")).isEmpty();
        assertThatThrownBy(() -> service.image(caller, classId, "other", 3L, 0, 600)).isInstanceOf(ResourceNotFoundException.class);
    }

    @Test
    void revisionChangeBetweenMetadataProbeAndPdfReadNeverCachesWrongPages() throws Exception {
        when(documents.revision(caller, classId, "board-1")).thenReturn(new OnlineClassDocumentService.Revision(3L, true));
        when(documents.workbookAtVersion(caller, classId, "board-1", 3L)).thenReturn(Optional.empty());
        assertThat(service.meta(caller, classId, "board-1")).isEmpty();
        assertThatThrownBy(() -> service.image(caller, classId, "board-1", 3L, 0, 600))
                .isInstanceOf(ResourceNotFoundException.class);
        when(documents.revision(caller, classId, "board-1")).thenReturn(new OnlineClassDocumentService.Revision(4L, true));
        when(documents.workbookAtVersion(caller, classId, "board-1", 4L)).thenReturn(Optional.of(pdf()));
        assertThat(service.meta(caller, classId, "board-1").orElseThrow().version()).isEqualTo(4L);
        assertThat(service.image(caller, classId, "board-1", 4L, 0, 600)).isNotEmpty();
    }

    @Test
    void neverServesAPictureWithoutAskingTheDocumentServiceFirst() {
        when(documents.revision(caller, classId, null)).thenThrow(new ResourceNotFoundException("no access"));
        assertThatThrownBy(() -> service.image(caller, classId, null, 1L, 0, 600)).isInstanceOf(ResourceNotFoundException.class);
        verify(documents, never()).workbookAtVersion(any(), any(), any(), anyLong());
    }
}
