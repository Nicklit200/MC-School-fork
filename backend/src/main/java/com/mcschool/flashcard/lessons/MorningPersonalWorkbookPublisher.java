package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import java.time.Instant;
import java.util.UUID;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Only automatic personal publication. Both insert-only slots and the job state are atomic. */
@Service
public class MorningPersonalWorkbookPublisher {
    private org.springframework.context.ApplicationEventPublisher events;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setEvents(org.springframework.context.ApplicationEventPublisher events) { this.events = events; }

    private void attached(java.util.UUID teacherId, String eventId, java.util.UUID studentId) {
        if (events != null) events.publishEvent(new WorkbookAutoSolutionService.WorkbookAttached(teacherId, eventId, studentId));
    }

    private static final org.slf4j.Logger LOG = org.slf4j.LoggerFactory.getLogger(MorningPersonalWorkbookPublisher.class);
    private final JdbcTemplate db;
    private final LessonHistoryRepository history;
    private final UserRepository users;
    private final LessonPdfDraftService drafts;
    private final LessonPreparationService preparations;
    private WorkbookPageSolutionService pageSolutions;

    @org.springframework.beans.factory.annotation.Autowired(required = false)
    void setPageSolutions(WorkbookPageSolutionService pageSolutions) { this.pageSolutions = pageSolutions; }

    public MorningPersonalWorkbookPublisher(JdbcTemplate db, LessonHistoryRepository history, UserRepository users,
            LessonPdfDraftService drafts, LessonPreparationService preparations) {
        this.db = db;
        this.history = history;
        this.users = users;
        this.drafts = drafts;
        this.preparations = preparations;
    }

    static boolean publishableAt(boolean byHand, UUID teacherId, Instant lessonStart, Instant now, boolean hasTarget) {
        return byHand
                ? OwnerSameDayWorkbookService.manualEligibleAt(teacherId, lessonStart, now, hasTarget)
                : OwnerSameDayWorkbookService.eligibleAt(teacherId, lessonStart, now, hasTarget);
    }

    @Transactional
    public boolean publish(AuthenticatedUser teacher, String eventId, UUID studentId, UUID claim, UUID draftId) {
        // A recovered/stale worker must never publish after losing its claim.
        var job = db.queryForList("""
            SELECT manual FROM morning_personal_workbook_jobs
            WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
            FOR UPDATE
            """, Boolean.class, teacher.id(), eventId, studentId, claim);
        if (job.isEmpty()) return false;
        // Started by hand from the lesson page: any lesson that has not begun, not only today's.
        boolean byHand = Boolean.TRUE.equals(job.get(0));

        var historyRow = history.findLockedByTeacherIdAndEventId(teacher.id(), eventId).orElse(null);
        if (historyRow == null || historyRow.getDeletedAt() != null
                || !publishableAt(byHand, teacher.id(), historyRow.toResponse().startsAt(),
                    Instant.now(), AiLessonPilotService.containsStudent(historyRow.toResponse(), studentId))
                || !users.existsByIdAndRoleAndStatusAndArchivedFalse(teacher.id(), Role.TEACHER, UserStatus.ACTIVE)
                || !users.existsByIdAndTeacherIdAndRoleAndStatusAndArchivedFalse(studentId, teacher.id(),
                    Role.STUDENT, UserStatus.ACTIVE)) return false;

        var workbook = drafts.previewFile(teacher, draftId, "workbook");
        var answers = drafts.previewFile(teacher, draftId, "answers");
        if (!eventId.equals(workbook.eventId()) || !eventId.equals(answers.eventId()))
            throw new IllegalArgumentException("Draft lesson mismatch");
        LessonPdfUpload.validate(workbook.bytes());
        LessonPdfUpload.validate(answers.bytes());
        // Retain shared files and every manual personal file. Insertion never updates.
        preparations.getOrCreate(teacher, eventId);
        int pupil = db.update("""
            INSERT INTO personal_lesson_workbooks(id,teacher_id,event_id,student_id,filename,workbook_pdf,version)
            VALUES (?,?,?,?,?,?,0) ON CONFLICT (teacher_id,event_id,student_id) DO NOTHING
            """, UUID.randomUUID(), teacher.id(), eventId, studentId, workbook.filename(), workbook.bytes());
        if (pupil != 1) return false;
        // Pilot accounts get the solutions in the answers panel instead of a separate answers PDF.
        boolean studentOnly = WorkbookPageSolutionService.enabledFor(teacher.id());
        int key = studentOnly ? 1 : db.update("""
            INSERT INTO personal_lesson_answers(id,teacher_id,event_id,student_id,filename,answers_pdf,version)
            VALUES (?,?,?,?,?,?,0) ON CONFLICT (teacher_id,event_id,student_id) DO NOTHING
            """, UUID.randomUUID(), teacher.id(), eventId, studentId, answers.filename(), answers.bytes());
        // Roll back the pupil insert if someone supplied answers during generation.
        if (key != 1) throw new IllegalStateException("PERSONAL_MATERIAL_ALREADY_ATTACHED");
        if (db.update("""
            UPDATE morning_personal_workbook_jobs SET state='SUCCEEDED', draft_id=?, error_code=NULL, updated_at=now()
            WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
            """, draftId, teacher.id(), eventId, studentId, claim) != 1)
            throw new IllegalStateException("MORNING_JOB_CLAIM_LOST");
        attached(teacher.id(), eventId, studentId);
        // The page-by-page solutions shown beside the pupil's workbook, as for connector publications.
        if (pageSolutions != null && studentOnly) {
            try {
                pageSolutions.writePersonalCurrent(teacher.id(), eventId, studentId, drafts.pageSolutionsForDraft(teacher, draftId));
            } catch (RuntimeException ex) {
                LOG.warn("Morning workbook page solutions not stored event={} type={}", eventId, ex.getClass().getSimpleName());
            }
        }
        return true;
    }
}
