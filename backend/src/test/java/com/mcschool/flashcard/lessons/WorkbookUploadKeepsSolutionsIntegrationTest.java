package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.lessons.WorkbookPageSolutionService.PageSolution;
import com.mcschool.flashcard.lessons.dto.GroupLessonResponse;
import com.mcschool.flashcard.users.*;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDPageContentStream;
import org.junit.jupiter.api.AfterAll;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIf;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.annotation.DirtiesContext;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.springframework.test.util.ReflectionTestUtils;

/** Adding tasks to a workbook must not remove the "how to solve" notes of the pages that stay. */
@SpringBootTest
@EnabledIf("databaseAvailable")
@DirtiesContext(classMode = DirtiesContext.ClassMode.AFTER_CLASS)
class WorkbookUploadKeepsSolutionsIntegrationTest {
    @Autowired private PersonalLessonWorkbookService personal;
    @Autowired private LessonPreparationService preparations;
    @Autowired private WorkbookPageSolutionService solutions;
    @Autowired private UserRepository users;
    @Autowired private JdbcTemplate jdbc;
    @MockitoBean private GoogleCalendarLessonService lessons;
    private User student;
    private AuthenticatedUser caller;

    @DynamicPropertySource
    static void database(DynamicPropertyRegistry properties) { McpTestDatabase.properties(properties); }
    static boolean databaseAvailable() { return McpTestDatabase.available(); }
    @AfterAll static void stopDatabase() { McpTestDatabase.stop(); }

    @BeforeEach
    void setup() {
        jdbc.execute("TRUNCATE TABLE users CASCADE");
        User teacher = User.activeTeacher("Owner", "owner@upload.test", "owner-upload", "unused");
        ReflectionTestUtils.setField(teacher, "id", PersonalLessonWorkbookService.PILOT_TEACHER_ID);
        teacher = users.saveAndFlush(teacher);
        student = users.saveAndFlush(User.managedStudent("Pupil", teacher));
        caller = new AuthenticatedUser(teacher.getId(), null, Role.TEACHER);
        when(lessons.listGroupLessons(caller)).thenReturn(List.of(new GroupLessonResponse(
                "event", "event", null, null, student.getId(), "Pupil", List.of(student.getId()),
                "Math", Instant.now(), Instant.now().plusSeconds(3600), null, null)));
    }

    /** One page per number, with a bar of that width: a drawing, not text. */
    private static byte[] pdf(int... widths) throws Exception {
        try (var document = new PDDocument(); var out = new ByteArrayOutputStream()) {
            for (int width : widths) {
                PDPage page = new PDPage();
                document.addPage(page);
                try (var ink = new PDPageContentStream(document, page)) { ink.addRect(50, 500, width, 20); ink.fill(); }
            }
            document.save(out);
            return out.toByteArray();
        }
    }
    private static List<PageSolution> notes() { return List.of(new PageSolution(1, "x=5"), new PageSolution(2, "x=6")); }
    private void personalWithNotes() throws Exception {
        personal.upload(caller, "event", student.getId(), "a.pdf", pdf(10, 20));
        solutions.writePersonalCurrent(caller.id(), "event", student.getId(), notes());
    }
    private void commonWithNotes() throws Exception {
        preparations.uploadWorkbook(caller, "event", "a.pdf", pdf(10, 20));
        solutions.save(caller, "event", new WorkbookPageSolutionService.SaveRequest(null, notes()));
    }
    private List<PageSolution> common() { return solutions.forCommonLesson(caller.id(), "event"); }
    private List<PageSolution> pupil() { return solutions.forLesson(caller.id(), "event", student.getId()); }

    @Test void addingAPdfToTheSharedBoardKeepsEveryNote() throws Exception {
        commonWithNotes();
        preparations.appendWorkbook(caller, "event", "b.pdf", pdf(30));
        assertThat(common()).isEqualTo(notes());
        preparations.appendWorkbook(caller, "event", "c.pdf", pdf(40), 6);
        assertThat(common()).isEqualTo(notes());
    }

    @Test void sameWorkbookWithNewTasksKeepsItsNotes() throws Exception {
        personalWithNotes();
        personal.upload(caller, "event", student.getId(), "b.pdf", pdf(10, 20, 30));
        assertThat(pupil()).isEqualTo(notes());
        commonWithNotes();
        preparations.uploadWorkbook(caller, "event", "b.pdf", pdf(10, 20, 30));
        assertThat(common()).isEqualTo(notes());
        preparations.prepareMaterials(caller, "event", null, "c.pdf", pdf(10, 20, 30, 40), null, null);
        assertThat(common()).isEqualTo(notes());
    }

    @Test void changedTasksNeverInheritOldAnswers() throws Exception {
        personalWithNotes();
        personal.upload(caller, "event", student.getId(), "b.pdf", pdf(10, 21));
        assertThat(pupil()).containsExactly(new PageSolution(1, "x=5"));
        personal.upload(caller, "event", student.getId(), "c.pdf", pdf(70, 80));
        assertThat(pupil()).isEmpty();
        commonWithNotes();
        preparations.uploadWorkbook(caller, "event", "b.pdf", pdf(70, 20));
        assertThat(common()).isEmpty();
    }
}
