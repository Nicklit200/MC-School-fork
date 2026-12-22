package com.mcschool.flashcard.liveclasses;

import static org.assertj.core.api.Assertions.assertThat;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.lessons.GoogleCalendarLessonService;
import com.mcschool.flashcard.lessons.LessonPreparation;
import com.mcschool.flashcard.lessons.LessonPreparationRepository;
import com.mcschool.flashcard.lessons.PersonalLessonWorkbook;
import com.mcschool.flashcard.lessons.PersonalLessonWorkbookRepository;
import com.mcschool.flashcard.lessons.TeacherFeatureService;
import com.mcschool.flashcard.lessons.WorkbookPageSolutionService;
import com.mcschool.flashcard.lessons.WorkbookPageSolutionService.PageSolution;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.io.ByteArrayOutputStream;
import java.time.Instant;
import java.util.List;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.DynamicPropertyRegistry;
import org.springframework.test.context.DynamicPropertySource;
import org.springframework.test.context.TestPropertySource;
import org.springframework.test.context.bean.override.mockito.MockitoBean;
import org.testcontainers.containers.PostgreSQLContainer;
import org.testcontainers.junit.jupiter.Container;
import org.testcontainers.junit.jupiter.Testcontainers;

/** A sheet added by Kolyn makes a new workbook version; the earlier "how to solve" notes must survive it. */
@SpringBootTest
@TestPropertySource(properties={"app.online-classes.enabled=true",
        "app.completed-lesson-report.initial-ms=86400000",
        "app.post-lesson-skill-review.initial-ms=86400000"})
@Testcontainers(disabledWithoutDocker=true)
class KolinAppendKeepsSolutionsIntegrationTest {
    @Container private static final PostgreSQLContainer<?> DATABASE=new PostgreSQLContainer<>("postgres:16-alpine");
    @Autowired UserRepository users;
    @Autowired OnlineClassRepository classes;
    @Autowired PersonalLessonWorkbookRepository workbooks;
    @Autowired LessonPreparationRepository preparations;
    @Autowired TeacherFeatureService features;
    @Autowired WorkbookPageSolutionService solutions;
    @Autowired KolinWorkbookAppendService append;
    @Autowired JdbcTemplate jdbc;
    @MockitoBean GoogleCalendarLessonService calendar;
    User teacher,pupil;
    OnlineClass room;
    AuthenticatedUser host;

    @DynamicPropertySource static void database(DynamicPropertyRegistry props){
        props.add("spring.datasource.url",DATABASE::getJdbcUrl);
        props.add("spring.datasource.username",DATABASE::getUsername);
        props.add("spring.datasource.password",DATABASE::getPassword);
        props.add("app.online-classes.idle-sweep-initial-ms",()->"86400000");
    }

    @BeforeEach void seed(){
        jdbc.execute("TRUNCATE TABLE users CASCADE");
        teacher=users.saveAndFlush(User.activeTeacher("Owner","owner@append.test","append-owner","unused"));
        pupil=users.saveAndFlush(User.managedStudent("Pupil",teacher));
        host=new AuthenticatedUser(teacher.getId(),teacher.getEmail(),teacher.getRole());
        Instant now=Instant.now();
        room=OnlineClass.forStudent(teacher,"append-event","append-event","Math",now.minusSeconds(60),now.plusSeconds(3600),pupil);
        room.start(now.minusSeconds(60));room=classes.saveAndFlush(room);
        assertThat(features.set(teacher.getId(),TeacherFeatureService.WORKBOOK_AUTO_SOLUTIONS,true)).isTrue();
    }

    private static byte[] pdf(int pages)throws Exception{
        try(var doc=new PDDocument();var out=new ByteArrayOutputStream()){
            for(int i=0;i<pages;i++)doc.addPage(new PDPage());
            doc.save(out);return out.toByteArray();
        }
    }
    private void common(int pages)throws Exception{
        var prep=LessonPreparation.create(teacher,"append-event");prep.attachWorkbook("shared.pdf",pdf(pages));
        preparations.saveAndFlush(prep);
        solutions.save(host,"append-event",new WorkbookPageSolutionService.SaveRequest(null,notes()));
    }
    private static List<PageSolution> notes(){return List.of(new PageSolution(1,"x=5"),new PageSolution(2,"x=6"));}
    private List<PageSolution> shown(){return solutions.forLesson(teacher.getId(),"append-event",pupil.getId());}

    @Test void personalNotesSurviveSeveralAppends()throws Exception{
        var row=PersonalLessonWorkbook.create(teacher.getId(),"append-event",pupil.getId());row.attach("mine.pdf",pdf(2));
        workbooks.saveAndFlush(row);
        solutions.writePersonalCurrent(teacher.getId(),"append-event",pupil.getId(),notes());
        assertThat(append.append(host,room,pupil.getId(),pdf(1)).fromPage()).isEqualTo(3);
        assertThat(shown()).isEqualTo(notes());
        append.append(host,room,pupil.getId(),pdf(1));
        assertThat(shown()).isEqualTo(notes());
    }

    @Test void firstPrivateCopyInheritsTheCommonNotesAndLeavesTheCommonOnes()throws Exception{
        common(2);
        append.append(host,room,pupil.getId(),pdf(1));
        assertThat(shown()).isEqualTo(notes());
        assertThat(solutions.forCommonLesson(teacher.getId(),"append-event")).isEqualTo(notes());
    }

    @Test void commonNotesSurviveAnAppendToTheSharedBoard()throws Exception{
        common(2);
        append.append(host,room,null,pdf(1));
        assertThat(solutions.forCommonLesson(teacher.getId(),"append-event")).isEqualTo(notes());
    }
}
