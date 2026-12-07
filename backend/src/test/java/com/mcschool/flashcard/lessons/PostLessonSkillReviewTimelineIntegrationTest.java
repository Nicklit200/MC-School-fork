package com.mcschool.flashcard.lessons;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.mcschool.flashcard.AbstractIntegrationTest;
import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.liveclasses.OnlineClass;
import com.mcschool.flashcard.liveclasses.OnlineClassRepository;
import com.mcschool.flashcard.skills.SkillBoardService;
import com.mcschool.flashcard.skills.SkillEvidenceService;
import com.mcschool.flashcard.skills.SkillMasteryService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import java.sql.Timestamp;
import java.time.Duration;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.UUID;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.bean.override.mockito.MockitoBean;

/** A lesson reviewed by the old analysis is reviewed once more, with writing times. */
class PostLessonSkillReviewTimelineIntegrationTest extends AbstractIntegrationTest {
    private static final String SKILL = "skill-fractions";

    @Autowired private UserRepository users;
    @Autowired private OnlineClassRepository classes;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private SkillBoardService boards;
    @Autowired private SkillEvidenceService evidence;
    @Autowired private SkillMasteryService mastery;
    @Autowired private PostLessonSkillReviewService reviews;
    @MockitoBean private PostLessonSkillAnalysisService analyzer;

    private User teacher;
    private User pupil;
    private OnlineClass room;
    private Instant start;
    private String workbook;
    private UUID oldEvidence;

    @BeforeEach
    void seedLessonReviewedByTheOldAnalysis() {
        teacher = users.save(User.activeTeacher("Teacher", "teacher@timeline.test", "timeline-teacher", "hash"));
        pupil = User.managedStudent("Семён Иванов", teacher);
        pupil.changeLearningProfile(13, null, null, null, null, null, null);
        pupil = users.save(pupil);
        User classmate = users.save(User.managedStudent("Алина Петрова", teacher));
        // Boards are not cleared between tests; grade 13 has no seeded board.
        jdbc.update("DELETE FROM skill_board_revisions WHERE board_id='grade-13-test'");
        jdbc.update("DELETE FROM skill_boards WHERE id='grade-13-test'");
        boards.create("grade-13-test", new SkillBoardService.Board(1, "Math 13", 13, "test",
                List.of(new SkillBoardService.Node(SKILL, "skill", "Дроби", "Brüche", "Сложение дробей",
                        "1/4+1/6", "Math 6", "blue", 0, 0, false)), List.of()), teacher.getId());

        start = Instant.now().minus(2, ChronoUnit.HOURS).truncatedTo(ChronoUnit.SECONDS);
        room = OnlineClass.forStudent(teacher, "timeline-event", "timeline-event", "Group lesson",
                start, start.plusSeconds(3600), pupil);
        room.start(start);
        room.end(start.plusSeconds(3600));
        room = classes.saveAndFlush(room);

        for (User attendee : List.of(pupil, classmate))
            jdbc.update("""
                INSERT INTO online_class_participants(id,class_id,user_id,class_role,first_joined_at)
                VALUES (?,?,?,'STUDENT',?)
                """, UUID.randomUUID(), room.getId(), attendee.getId(), Timestamp.from(start));

        workbook = "personal-workbook-" + pupil.getId();
        UUID page3 = UUID.randomUUID();
        jdbc.update("""
            INSERT INTO online_class_annotation_documents(id,class_id,target_type,target_id,page_index)
            VALUES (?,?,'WHITEBOARD',?,2)
            """, page3, room.getId(), workbook);
        long sequence = 1;
        for (int second : new int[] {600, 620, 900})
            stroke(page3, sequence++, pupil, second);
        stroke(page3, sequence, teacher, 1000);
        jdbc.update("""
            INSERT INTO completed_lesson_documents(id,teacher_id,event_id,class_id,board_id,filename,pdf)
            VALUES (?,?,?,?,?,'workbook.pdf',?)
            """, UUID.randomUUID(), teacher.getId(), "timeline-event", room.getId(), workbook,
                "%PDF-1.4 test".getBytes());

        // What the first version left behind: a finished job and an "unclear" observation.
        jdbc.update("""
            INSERT INTO post_lesson_skill_review_jobs
                (class_id,teacher_id,event_id,roster_json,total_students,processed_students,state,
                 attempts,created_at,finished_at)
            VALUES (?,?,'timeline-event',CAST(? AS jsonb),1,1,'DONE',1,?,?)
            """, room.getId(), teacher.getId(), "[\"" + pupil.getId() + "\"]",
                Timestamp.from(start.plusSeconds(3700)), Timestamp.from(start.plusSeconds(3800)));
        jdbc.update("""
            INSERT INTO post_lesson_skill_review_students
                (class_id,student_id,board_id,state,observations,mastery_updates,lesson_summary)
            VALUES (?,?,'grade-13-test','RECORDED',1,0,'Работали над дробями.')
            """, room.getId(), pupil.getId());
        oldEvidence = evidence.record("grade-13-test", pupil.getId(), new SkillEvidenceService.Observation(
                SKILL, "LESSON", room.getId() + ":" + workbook + "#3", "UNKNOWN",
                "Решение видно, но неясно, сам ли ученик решал", "1/4+1/6=5/12",
                start.plusSeconds(3800), null, null, null,
                PostLessonSkillReviewService.evidenceKey(room.getId(), SKILL, 1)),
                teacherPrincipal()).evidence().id();
    }

    private void stroke(UUID document, long sequence, User actor, int second) {
        jdbc.update("""
            INSERT INTO online_class_annotation_events
                (id,document_id,operation_id,sequence,actor_id,layer_owner_id,operation_type,payload,created_at)
            VALUES (?,?,?,?,?,?,'ADD','{}',?)
            """, UUID.randomUUID(), document, UUID.randomUUID(), sequence, actor.getId(), actor.getId(),
                Timestamp.from(start.plusSeconds(second)));
    }

    private AuthenticatedUser teacherPrincipal() {
        return new AuthenticatedUser(teacher.getId(), null, Role.TEACHER);
    }

    /** Live segments stored as they end, on a clock that began 48 hours before the room. */
    private void liveTranscriptOnAnOffsetClock() {
        long origin = 172_800;
        for (int second : new int[] {500, 1200})
            jdbc.update("""
                INSERT INTO online_class_transcript_segments
                    (id,class_id,provider_segment_id,user_id,start_ms,end_ms,text,created_at)
                VALUES (?,?,?,?,?,?,'Алина, проверь знак',?)
                """, UUID.randomUUID(), room.getId(), "seg-" + second, teacher.getId(),
                    (origin + second - 2) * 1000, (origin + second) * 1000,
                    Timestamp.from(start.plusSeconds(second)));
    }

    private PostLessonSkillAnalysisService.LessonTimeline reviewAgain() throws Exception {
        when(analyzer.analyzeWithSummary(any(), any(), any(), any(), any(), any(), any(), any(), any(), any()))
                .thenReturn(new PostLessonSkillAnalysisService.AnalysisResult(List.of(
                        new PostLessonSkillAnalysisService.Observation(SKILL, "INDEPENDENT", "CORRECT",
                                "WRITING", 2, 92, "Сам решил две задачи на сложение дробей",
                                "Стр. 3: 1/4+1/6=5/12", workbook, 3)), ""));
        // The V138 migration statement, run here because the schema was migrated empty.
        jdbc.update("""
            UPDATE post_lesson_skill_review_jobs
            SET state='QUEUED',attempts=0,failure_code=NULL,worker_id=NULL,lease_until=NULL,
                finished_at=NULL,processed_students=0,updated_at=now()
            WHERE state IN ('DONE','PARTIAL','FAILED')
            """);

        reviews.tick();
        String state = "";
        long until = System.nanoTime() + Duration.ofSeconds(15).toNanos();
        while (System.nanoTime() < until) {
            state = jdbc.queryForObject("SELECT state FROM post_lesson_skill_review_jobs WHERE class_id=?",
                    String.class, room.getId());
            if (!"QUEUED".equals(state) && !"RUNNING".equals(state)) break;
            Thread.sleep(50);
        }
        assertThat(state).isEqualTo("DONE");

        ArgumentCaptor<PostLessonSkillAnalysisService.LessonTimeline> timeline =
                ArgumentCaptor.forClass(PostLessonSkillAnalysisService.LessonTimeline.class);
        verify(analyzer).analyzeWithSummary(any(), any(), any(), any(), any(), any(), any(), any(), any(),
                timeline.capture());
        return timeline.getValue();
    }

    @Test
    void reviewsTheLessonAgainOnTheTranscriptClockAndSupersedesTheUnclearObservation() throws Exception {
        liveTranscriptOnAnOffsetClock();
        var timeline = reviewAgain();
        assertThat(timeline.writing()).isEqualTo(
                "t=173400s-173420s PUPIL wrote " + workbook + "#3 (2 strokes)\n"
                + "t=173700s-173700s PUPIL wrote " + workbook + "#3 (1 strokes)\n"
                + "t=173800s-173800s TEACHER wrote on this pupil's board " + workbook + "#3 (1 strokes)\n");
        assertThat(timeline.classmates()).containsExactly("Алина");

        var row = jdbc.queryForMap("""
            SELECT state,analysis_version,mastery_updates,lesson_summary
            FROM post_lesson_skill_review_students WHERE class_id=? AND student_id=?
            """, room.getId(), pupil.getId());
        assertThat(row).containsEntry("state", "RECORDED").containsEntry("analysis_version", 2)
                .containsEntry("mastery_updates", 1)
                // A blank new summary keeps the parent's earlier recap.
                .containsEntry("lesson_summary", "Работали над дробями.");

        var replacement = jdbc.queryForMap("""
            SELECT autonomy,mastery_after,supersedes_id,correction_reason FROM student_skill_evidence
            WHERE idempotency_key=?
            """, PostLessonSkillReviewService.evidenceKey(room.getId(), SKILL, 2));
        assertThat(replacement).containsEntry("autonomy", "INDEPENDENT")
                .containsEntry("mastery_after", 60).containsEntry("supersedes_id", oldEvidence)
                .containsEntry("correction_reason", "Урок пересчитан с учётом времени записи");
        assertThat(mastery.get("grade-13-test", pupil.getId(), teacherPrincipal()).mastery())
                .containsEntry(SKILL, 60);
    }

    @Test
    void withoutALiveTranscriptWritingCountsFromTheRoomStart() throws Exception {
        assertThat(reviewAgain().writing()).startsWith(
                "t=600s-620s PUPIL wrote " + workbook + "#3 (2 strokes)\n");
    }
}
