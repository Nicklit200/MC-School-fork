package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.drive.GoogleDriveService;
import com.mcschool.flashcard.groups.StudentGroupMemberRepository;
import com.mcschool.flashcard.groups.StudentGroupRepository;
import com.mcschool.flashcard.homeworks.Homework;
import com.mcschool.flashcard.homeworks.HomeworkPdfService;
import com.mcschool.flashcard.homeworks.HomeworkRepository;
import com.mcschool.flashcard.homeworks.dto.HomeworkResponse;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.test.util.ReflectionTestUtils;
import org.springframework.web.multipart.MultipartFile;

class McpHomeworkSeriesServiceTest {
    private static final LocalDate DATE = LocalDate.of(2026, 12, 10);
    private final UserRepository users = mock(UserRepository.class);
    private final HomeworkRepository homeworks = mock(HomeworkRepository.class);
    private final HomeworkPdfService pdfService = mock(HomeworkPdfService.class);
    private final List<Homework> saved = new ArrayList<>();
    private McpHomeworkSeriesService service;
    private AuthenticatedUser teacher;
    private User student;
    private byte[] original;
    private byte[] extra;

    @BeforeEach
    void setUp() throws Exception {
        User teacherUser = User.activeTeacher("Teacher", "teacher@test.local", "teacher", "unused");
        ReflectionTestUtils.setField(teacherUser, "id", UUID.randomUUID());
        teacher = new AuthenticatedUser(teacherUser.getId(), "teacher@test.local", Role.TEACHER);
        student = User.managedStudent("Student", teacherUser);
        ReflectionTestUtils.setField(student, "id", UUID.randomUUID());
        when(users.findById(student.getId())).thenReturn(Optional.of(student));
        when(homeworks.findAllByStudentIdOrderByStartDateDescCreatedAtDesc(student.getId()))
                .thenAnswer(invocation -> new ArrayList<>(saved));
        service = new McpHomeworkSeriesService(users, mock(StudentGroupRepository.class),
                mock(StudentGroupMemberRepository.class), homeworks, pdfService, mock(GoogleDriveService.class));
        original = pdf(1);
        extra = pdf(2);
        when(pdfService.createWorksheetHomework(eq(teacher), eq(student.getId()), any(LocalDate.class), any(MultipartFile.class)))
                .thenAnswer(invocation -> {
                    LocalDate day = invocation.getArgument(2);
                    MultipartFile file = invocation.getArgument(3);
                    Homework created = Homework.create(student, day);
                    created.attachWorksheet(file.getOriginalFilename(), file.getBytes(), 2);
                    saved.add(0, created);
                    return HomeworkResponse.from(created, Map.of());
                });
    }

    @Test
    void addsDifferentOneDayPdfAfterSubmissionAndDoesNotDuplicateOnRetry() throws Exception {
        Homework previous = worksheet("original.pdf", original);
        previous.submitWorksheet("submitted.pdf", original, Instant.parse("2026-12-10T10:00:00Z"));

        Map<String, Object> assigned = assign(1, extra, "extra.pdf");
        assertThat(assigned.get("created")).isEqualTo(1);
        assertThat(assigned.get("replacedExisting")).isEqualTo(0);
        assertThat(saved).hasSize(2);
        assertThat(previous.isSubmitted()).isTrue();
        assertThat(previous.getSubmittedPdf()).isEqualTo(original);
        assertThat(saved.get(0).getWorksheetPdf()).isEqualTo(extra);

        Map<String, Object> retry = assign(1, extra, "renamed.pdf");
        assertThat(retry.get("created")).isEqualTo(0);
        assertThat(retry.get("skippedExisting")).isEqualTo(1);
        assertThat((List<?>) retry.get("assignments")).hasSize(1);
        assertThat(((Map<?, ?>) ((List<?>) retry.get("assignments")).get(0)).get("homeworkId"))
                .isEqualTo(saved.get(0).getId().toString());
        assertThat(saved).hasSize(2);
        verify(pdfService, times(1)).createWorksheetHomework(eq(teacher), eq(student.getId()), eq(DATE), any(MultipartFile.class));
        verify(pdfService, never()).uploadWorksheet(any(), any(), any());
    }

    @Test
    void identicalSubmittedPdfIsSkippedWithoutReopeningSubmission() throws Exception {
        Homework previous = worksheet("original.pdf", original);
        previous.submitWorksheet("submitted.pdf", original, Instant.parse("2026-12-10T10:00:00Z"));

        Map<String, Object> assigned = assign(1, original, "renamed.pdf");
        assertThat(assigned.get("created")).isEqualTo(0);
        assertThat(assigned.get("skippedExisting")).isEqualTo(1);
        assertThat(previous.isSubmitted()).isTrue();
        verifyNoInteractions(pdfService);
    }

    @Test
    void stillReplacesUnsubmittedIndividualWorksheetWhenNoSubmissionExists() throws Exception {
        Homework pending = worksheet("original.pdf", original);
        Map<String, Object> assigned = assign(1, extra, "extra.pdf");

        assertThat(assigned.get("created")).isEqualTo(0);
        assertThat(assigned.get("replacedExisting")).isEqualTo(1);
        verify(pdfService).uploadWorksheet(eq(teacher), eq(pending.getId()), any(MultipartFile.class));
        verify(pdfService, never()).createWorksheetHomework(any(), any(), any(), any());
    }

    @Test
    void multiDaySeriesStillSkipsSubmittedDates() throws Exception {
        Homework previous = worksheet("original.pdf", original);
        previous.submitWorksheet("submitted.pdf", original, Instant.parse("2026-12-10T10:00:00Z"));

        Map<String, Object> assigned = assign(2, extra, "extra.pdf");
        assertThat(assigned.get("created")).isEqualTo(1);
        assertThat(assigned.get("skippedExisting")).isEqualTo(1);
        assertThat(previous.isSubmitted()).isTrue();
        verify(pdfService, never()).createWorksheetHomework(eq(teacher), eq(student.getId()), eq(DATE), any());
        verify(pdfService).createWorksheetHomework(eq(teacher), eq(student.getId()), eq(DATE.plusDays(1)), any());
    }

    private Homework worksheet(String filename, byte[] bytes) {
        Homework homework = Homework.create(student, DATE);
        homework.attachWorksheet(filename, bytes, 1);
        saved.add(0, homework);
        return homework;
    }

    private Map<String, Object> assign(int days, byte[] bytes, String filename) throws Exception {
        return service.assignDirectSeries(teacher, "student", student.getId(), DATE, days, List.of(bytes), List.of(filename));
    }

    private static byte[] pdf(int pages) throws Exception {
        try (PDDocument document = new PDDocument(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            for (int i = 0; i < pages; i++) document.addPage(new PDPage());
            document.save(out);
            return out.toByteArray();
        }
    }
}
