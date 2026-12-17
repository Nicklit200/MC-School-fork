package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.groups.StudentGroupMemberRepository;
import com.mcschool.flashcard.liveclasses.OnlineClass;
import com.mcschool.flashcard.liveclasses.OnlineClassAccessService;
import com.mcschool.flashcard.liveclasses.OnlineClassRepository;
import com.mcschool.flashcard.liveclasses.OnlineClassStatus;
import com.mcschool.flashcard.liveclasses.PersonalBoard;
import com.mcschool.flashcard.skills.SkillBoardService;
import com.mcschool.flashcard.skills.SkillEvidenceService;
import com.mcschool.flashcard.skills.SkillMasteryService;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import jakarta.annotation.PreDestroy;
import java.time.Instant;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.atomic.AtomicBoolean;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.PlatformTransactionManager;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.ObjectMapper;

/**
 * Server-owned post-lesson skill review, independent of post-lesson homework.
 * Called only after the teacher's End for all transaction commits; the browser
 * has already exported all personal board PDFs before making that request.
 * A durable job survives app restarts, and completed pupils are never retried.
 */
@Service
public class PostLessonSkillReviewService {
    private static final Logger LOG = LoggerFactory.getLogger(PostLessonSkillReviewService.class);
    private static final int MAX_ATTEMPTS = 3;
    private static final int MAX_PUPILS = 25;
    /**
     * 2: the analysis sees when the pupil wrote and who the teacher was talking to.
     * Pupils reviewed by an older version are reviewed again once; the new
     * observation supersedes the old one instead of editing it.
     */
    static final int ANALYSIS_VERSION = 2;
    static final int WRITING_BURST_GAP_SECONDS = 90;
    static final int MAX_WRITING_LINES = 200;
    private static final int MAX_PDFS = 2;
    // Keep the entire authenticated pupil/teacher dialogue. The analysis service
    // windows long lessons explicitly; never silently drop their final answers.
    private static final int MAX_ATTRIBUTED_TRANSCRIPT_CHARS = 180_000;

    private record Job(UUID classId, UUID teacherId, String eventId, String rosterJson, int attempts) {}
    private record StudentResult(String state, String boardId, String detail,
                                 List<PostLessonSkillAnalysisService.Observation> proposals,
                                 int archivedPdfs,int verifiedInkPages,boolean verifiedSpeech,
                                 String lessonSummary) {
        StudentResult(String state,String boardId,String detail,List<PostLessonSkillAnalysisService.Observation> proposals) {
            this(state,boardId,detail,proposals,0,0,false,"");
        }
    }

    public record ReportRecipient(UUID id,String name) {}
    public record ReportObservation(String skillId,String skillTitle,String autonomy,String correctness,
            String origin,int correctExamples,int confidence,String explanation,String excerpt,
            String sourceBoardId,int pageNumber) {}
    public record PreviewReport(UUID studentId,String studentName,String state,String detail,
            int archivedPdfs,int verifiedInkPages,boolean verifiedSpeech,List<ReportObservation> observations) {}

    private final JdbcTemplate jdbc;
    private final ObjectMapper json;
    private final TransactionTemplate tx;
    private final OnlineClassRepository classes;
    private final OnlineClassAccessService classAccess;
    private final LessonParticipantsService lessonParticipants;
    private final StudentGroupMemberRepository groupMembers;
    private final UserRepository users;
    private final SkillBoardService boards;
    private final SkillMasteryService mastery;
    private final SkillEvidenceService evidence;
    private final LessonPreparationRepository preparations;
    private final PostLessonSkillAnalysisService analyzer;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(r -> {
        Thread thread = new Thread(r, "mindcrafti-post-lesson-skill-review");
        thread.setDaemon(true);
        return thread;
    });
    private final AtomicBoolean busy = new AtomicBoolean(false);
    private final UUID workerId = UUID.randomUUID();

    public PostLessonSkillReviewService(JdbcTemplate jdbc, ObjectMapper json,
            PlatformTransactionManager manager, OnlineClassRepository classes,
            OnlineClassAccessService classAccess, LessonParticipantsService lessonParticipants,
            StudentGroupMemberRepository groupMembers, UserRepository users,
            SkillBoardService boards, SkillMasteryService mastery,
            SkillEvidenceService evidence, LessonPreparationRepository preparations,
            PostLessonSkillAnalysisService analyzer) {
        this.jdbc=jdbc; this.json=json; this.tx=new TransactionTemplate(manager);
        this.classes=classes; this.classAccess=classAccess; this.lessonParticipants=lessonParticipants;
        this.groupMembers=groupMembers; this.users=users; this.boards=boards;
        this.mastery=mastery; this.evidence=evidence; this.preparations=preparations;
        this.analyzer=analyzer;
    }

    /** This method must run AFTER the room-end database transaction commits. */
    // Spring's afterCommit callback still has the ended room's old resources bound.
    // A fresh transaction is mandatory or the queued job may never commit.
    @Transactional(propagation=org.springframework.transaction.annotation.Propagation.REQUIRES_NEW)
    public void enqueueEndedClass(UUID classId) {
        OnlineClass room = classes.findById(classId).orElse(null);
        if(room == null || room.getStatus() != OnlineClassStatus.ENDED
                || room.getEventId() == null || room.getEventId().isBlank()
                || room.isTeacherOnly()) return;
        UUID teacherId = room.getTeacher().getId();
        List<User> pupils;
        if (lessonParticipants.hasLesson(teacherId,room.getEventId())) {
            pupils = lessonParticipants.students(teacherId,room.getEventId());
        } else if (room.getGroup()!=null) {
            pupils = groupMembers.findAllByGroupIdOrderByStudentFullNameAsc(room.getGroup().getId())
                    .stream().map(member->member.getStudent()).toList();
        } else if (room.getStudent()!=null) {
            pupils = List.of(room.getStudent());
        } else {
            return;
        }
        // A timetable slot is not attendance. The queued snapshot must contain
        // only assigned pupils who actually joined, wrote on their personal board,
        // or spoke in an authenticated transcript. This also covers browser/media
        // failures when a pupil still worked on the board.
        List<String> roster = pupils.stream()
                .filter(student->student.getRole()==Role.STUDENT
                        && student.getStatus()==UserStatus.ACTIVE && !student.isArchived()
                        && student.getTeacher()!=null && teacherId.equals(student.getTeacher().getId()))
                .map(User::getId).distinct()
                .filter(studentId->participated(classId,studentId))
                .limit(MAX_PUPILS+1)
                .map(UUID::toString).toList();
        if(roster.isEmpty()) {
            LOG.info("Skill review skipped class={} reason=NO_ATTENDEES",classId);
            return;
        }
        if(roster.size()>MAX_PUPILS) return;
        jdbc.update("""
            INSERT INTO post_lesson_skill_review_jobs
                (class_id,teacher_id,event_id,roster_json,total_students)
            VALUES(?,?,?,CAST(? AS jsonb),?)
            ON CONFLICT(class_id) DO NOTHING
            """,classId,teacherId,room.getEventId(),json.writeValueAsString(roster),roster.size());
        LOG.info("Skill review queued class={} pupils={}",classId,roster.size());
    }

    /**
     * Review one pupil of an ended lesson again, e.g. after a trial guest's grade
     * was set. Creates the job when the lesson was never queued.
     */
    @Transactional
    public void requeuePupil(UUID classId,UUID studentId) {
        jdbc.update("DELETE FROM post_lesson_skill_review_students WHERE class_id=? AND student_id=?",
                classId,studentId);
        int requeued=jdbc.update("""
            UPDATE post_lesson_skill_review_jobs
            SET state='QUEUED',attempts=0,failure_code=NULL,worker_id=NULL,lease_until=NULL,
                finished_at=NULL,updated_at=now()
            WHERE class_id=? AND state IN ('DONE','PARTIAL','FAILED')
            """,classId);
        if(requeued==0)enqueueEndedClass(classId);
    }

    /**
     * Confirm participation from server-owned attendance or authenticated pupil
     * activity, never from a scheduled group membership or an admission flag.
     * An admitted pupil who never entered and never worked must not get a review.
     */
    boolean participated(UUID classId, UUID studentId) {
        Boolean present=jdbc.queryForObject("""
            SELECT
              EXISTS (
                SELECT 1 FROM online_class_participants p
                WHERE p.class_id=? AND p.user_id=? AND p.class_role='STUDENT'
                  AND p.first_joined_at IS NOT NULL
              )
              OR EXISTS (
                SELECT 1 FROM online_class_annotation_events ev
                JOIN online_class_annotation_documents doc ON doc.id=ev.document_id
                WHERE doc.class_id=? AND doc.target_type='WHITEBOARD'
                  AND doc.target_id IN (?,?)
                  AND ev.actor_id=? AND ev.layer_owner_id=?
                  AND ev.operation_type IN ('ADD','UPDATE')
              )
              OR EXISTS (
                SELECT 1 FROM online_class_transcript_segments seg
                WHERE seg.class_id=? AND seg.user_id=?
                  AND length(btrim(seg.text))>0
              )
            """,Boolean.class,classId,studentId,classId,
                PersonalBoard.targetIdFor(studentId),PersonalBoard.workbookTargetIdFor(studentId),
                studentId,studentId,classId,studentId);
        return Boolean.TRUE.equals(present);
    }

    /** Ownership-safe diagnostic; does not leak a different teacher's class. */
    @Transactional(readOnly=true)
    public Map<String,Object> status(AuthenticatedUser teacher,UUID classId) {
        classAccess.requireHost(teacher,classId);
        List<Map<String,Object>> jobs=jdbc.query("""
            SELECT state,total_students,processed_students,attempts,failure_code,finished_at
            FROM post_lesson_skill_review_jobs WHERE class_id=?
            """,(rs,i)->{
                Map<String,Object> row=new LinkedHashMap<>();
                row.put("state",rs.getString("state"));
                row.put("totalStudents",rs.getInt("total_students"));
                row.put("processedStudents",rs.getInt("processed_students"));
                row.put("attempts",rs.getInt("attempts"));
                row.put("failureCode",Objects.toString(rs.getString("failure_code"),""));
                row.put("finishedAt",rs.getTimestamp("finished_at")==null?"":rs.getTimestamp("finished_at").toInstant().toString());
                return row;
            },classId);
        if(jobs.isEmpty())return Map.of("state","NONE");
        var status=new LinkedHashMap<>(jobs.get(0));
        status.put("students",jdbc.query("""
            SELECT student_id,state,observations,mastery_updates,detail,board_id
            FROM post_lesson_skill_review_students WHERE class_id=?
            ORDER BY student_id
            """,(rs,i)->Map.of("studentId",rs.getObject("student_id",UUID.class).toString(),
                    "state",rs.getString("state"),"observations",rs.getInt("observations"),
                    "masteryUpdates",rs.getInt("mastery_updates"),
                    "detail",Objects.toString(rs.getString("detail"),""),
                    "boardId",Objects.toString(rs.getString("board_id"),"")),classId));
        return status;
    }

    /**
     * Explicit staff retry of a failed automatic review. Keep the historical
     * roster and all committed pupil results/evidence. The worker skips pupils
     * already processed at the current analysis version. A single conditional
     * update prevents concurrent retries and cannot reset an active job.
     */
    @Transactional
    public Map<String,Object> retry(AuthenticatedUser teacher,UUID classId) {
        OnlineClass room=classAccess.requireHost(teacher,classId);
        if(room.getStatus()!=OnlineClassStatus.ENDED || room.isTeacherOnly())
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,"Finish the online lesson first");
        int changed=jdbc.update("""
            UPDATE post_lesson_skill_review_jobs
            SET state='QUEUED',attempts=0,failure_code=NULL,worker_id=NULL,
                lease_until=NULL,finished_at=NULL,updated_at=now()
            WHERE class_id=? AND teacher_id=? AND state='FAILED'
            """,classId,room.getTeacher().getId());
        if(changed!=1)
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,"Only a failed skill review can be retried");
        LOG.info("Skill review explicitly requeued class={}",classId);
        return Map.of("classId",classId.toString(),"state","QUEUED");
    }

    /** Manual report selection uses the historical class roster, never arbitrary pupil IDs. */
    @Transactional(readOnly=true)
    public List<ReportRecipient> previewRecipients(AuthenticatedUser teacher,UUID classId) {
        OnlineClass room=classAccess.requireHost(teacher,classId);
        if(room.getStatus()!=OnlineClassStatus.ENDED || room.isTeacherOnly()
                || room.getEventId()==null || room.getEventId().isBlank())
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.CONFLICT,"Finish the online lesson first");
        return reportRoster(teacher,room);
    }

    @SuppressWarnings("unchecked")
    private List<ReportRecipient> reportRoster(AuthenticatedUser teacher,OnlineClass room) {
        List<String> saved=jdbc.query("""
                SELECT roster_json::text FROM post_lesson_skill_review_jobs
                WHERE class_id=? AND teacher_id=?
                """,(rs,i)->rs.getString(1),room.getId(),room.getTeacher().getId());
        List<UUID> ids;
        if(!saved.isEmpty()) {
            List<String> snapshot=json.readValue(saved.get(0),List.class);
            ids=snapshot.stream().map(UUID::fromString).toList();
        } else if(lessonParticipants.hasLesson(room.getTeacher().getId(),room.getEventId())) {
            ids=lessonParticipants.students(room.getTeacher().getId(),room.getEventId()).stream().map(User::getId).toList();
        } else if(room.getStudent()!=null) {
            ids=List.of(room.getStudent().getId());
        } else {
            // Older group lessons without a snapshot: only actual admitted/joined pupils.
            ids=jdbc.query("""
                    SELECT user_id FROM online_class_participants
                    WHERE class_id=? AND class_role='STUDENT'
                      AND (first_joined_at IS NOT NULL OR admission_state='ADMITTED')
                    ORDER BY created_at
                    """,(rs,i)->rs.getObject("user_id",UUID.class),room.getId());
        }
        if(ids.size()>MAX_PUPILS)
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.BAD_REQUEST,"Too many pupils");
        return ids.stream().distinct().map(users::findById).flatMap(java.util.Optional::stream)
                .filter(s->s.getRole()==Role.STUDENT && s.getStatus()==UserStatus.ACTIVE
                        && !s.isArchived() && s.getTeacher()!=null && room.getTeacher().getId().equals(s.getTeacher().getId()))
                .map(s->new ReportRecipient(s.getId(),s.getFullName())).toList();
    }

    /** Same evidence pipeline as the automatic worker, without any mastery/evidence writes. */
    public PreviewReport preview(AuthenticatedUser teacher,UUID classId,UUID studentId,String focus) throws Exception {
        if(focus!=null && focus.length()>3000)throw new IllegalArgumentException("Teacher focus is too long");
        var target=tx.execute(st->{
            OnlineClass room=classAccess.requireHost(teacher,classId);
            if(room.getStatus()!=OnlineClassStatus.ENDED || room.isTeacherOnly()
                    || room.getEventId()==null || room.getEventId().isBlank())
                throw new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.CONFLICT,"Finish the online lesson first");
            ReportRecipient pupil=reportRoster(teacher,room).stream()
                    .filter(s->s.id().equals(studentId)).findFirst()
                    .orElseThrow(()->new com.mcschool.flashcard.common.ResourceNotFoundException("Lesson pupil not found"));
            return new java.util.AbstractMap.SimpleImmutableEntry<>(
                    new Job(classId,room.getTeacher().getId(),room.getEventId(),"[]",1),pupil);
        });
        if(target==null)throw new IllegalStateException("REPORT_TARGET_MISSING");
        StudentResult result=review(target.getKey(),studentId,focus);
        Map<String,String> names=new LinkedHashMap<>();
        if(result.boardId()!=null && !result.proposals().isEmpty())
            for(var node:boards.get(result.boardId()).data().nodes()) names.put(node.id(),node.title());
        List<ReportObservation> observations=result.proposals().stream().map(row->new ReportObservation(
                row.skillId(),names.getOrDefault(row.skillId(),row.skillId()),row.autonomy(),row.correctness(),
                row.origin(),row.correctExamples(),row.confidence(),row.explanation(),row.excerpt(),
                row.sourceBoardId(),row.pageNumber())).toList();
        return new PreviewReport(studentId,target.getValue().name(),
                "RECORDED".equals(result.state())?"READY":result.state(),result.detail(),
                result.archivedPdfs(),result.verifiedInkPages(),result.verifiedSpeech(),observations);
    }

    @Scheduled(fixedDelayString="${app.post-lesson-skill-review.poll-ms:6000}",initialDelayString="${app.post-lesson-skill-review.initial-ms:14000}")
    public void tick() {
        if (!busy.compareAndSet(false,true)) return;
        Job job=null;
        try {
            job=tx.execute(st->claim());
            if(job==null){busy.set(false);return;}
            final Job selected=job;
            worker.submit(()->{
                try { process(selected); }
                catch(Exception failure) { fail(selected,failure); }
                finally { busy.set(false); }
            });
        } catch(RuntimeException failure) {
            busy.set(false);
            LOG.warn("Skill review queue exception type={}",failure.getClass().getSimpleName());
        }
    }

    private Job claim() {
        jdbc.update("""
            UPDATE post_lesson_skill_review_jobs
            SET state='QUEUED',worker_id=NULL,lease_until=NULL,updated_at=now()
            WHERE state='RUNNING' AND lease_until<now() AND attempts<?
            """,MAX_ATTEMPTS);
        jdbc.update("""
            UPDATE post_lesson_skill_review_jobs
            SET state='FAILED',failure_code='WORKER_INTERRUPTED',worker_id=NULL,
                lease_until=NULL,finished_at=now(),updated_at=now()
            WHERE state='RUNNING' AND lease_until<now() AND attempts>=?
            """,MAX_ATTEMPTS);
        return jdbc.query("""
            UPDATE post_lesson_skill_review_jobs
            SET state='RUNNING',attempts=attempts+1,worker_id=?,
                lease_until=now()+INTERVAL '15 minutes',updated_at=now()
            WHERE class_id=(
                SELECT class_id FROM post_lesson_skill_review_jobs
                WHERE state='QUEUED' AND created_at < now()-INTERVAL '5 seconds'
                  AND attempts < ?
                ORDER BY created_at FOR UPDATE SKIP LOCKED LIMIT 1
            )
            RETURNING class_id,teacher_id,event_id,roster_json::text,attempts
            """,(rs,i)->new Job(rs.getObject("class_id",UUID.class),
                    rs.getObject("teacher_id",UUID.class),rs.getString("event_id"),
                    rs.getString("roster_json"),rs.getInt("attempts")),workerId,MAX_ATTEMPTS)
                .stream().findFirst().orElse(null);
    }

    private void process(Job job)throws Exception {
        @SuppressWarnings("unchecked")
        List<String> roster = json.readValue(job.rosterJson(),List.class);
        if (roster.size()>MAX_PUPILS) throw new IllegalStateException("SKILL_REVIEW_ROSTER_TOO_LARGE");
        Exception firstFailure=null;
        for (String entry : roster) {
            UUID studentId=UUID.fromString(entry);
            boolean already=Boolean.TRUE.equals(tx.execute(st->jdbc.query("""
                SELECT 1 FROM post_lesson_skill_review_students
                WHERE class_id=? AND student_id=? AND analysis_version>=?
                """,(rs,i)->1,job.classId(),studentId,ANALYSIS_VERSION).stream().findFirst().isPresent()));
            if(already)continue;
            // The model runs OUTSIDE transactions. This service never locks the
            // classroom or the pupil's board while waiting on an AI provider.
            // A long analysis of one pupil must not cost the lease for the others.
            tx.executeWithoutResult(st->jdbc.update("""
                UPDATE post_lesson_skill_review_jobs
                SET lease_until=now()+INTERVAL '30 minutes',updated_at=now()
                WHERE class_id=? AND worker_id=? AND state='RUNNING'
                """,job.classId(),workerId));
            StudentResult result;
            try {
                result=review(job,studentId);
            } catch(Exception failure) {
                // One pupil's failed analysis must not leave the rest of the group
                // without a review: go on, and let the job retry only this pupil.
                if(failure instanceof InterruptedException) throw failure;
                LOG.warn("Skill review pupil failed class={} code={}",job.classId(),safeFailureCode(failure));
                if(firstFailure==null) firstFailure=failure;
                continue;
            }
            final StudentResult done=result;
            tx.executeWithoutResult(st->commitPupil(job,studentId,done));
        }
        if(firstFailure!=null) throw firstFailure;
        tx.executeWithoutResult(st->{
            Integer errors=jdbc.queryForObject("""
                SELECT count(*) FROM post_lesson_skill_review_students
                WHERE class_id=? AND state='ERROR'
                """,Integer.class,job.classId());
            jdbc.update("""
                UPDATE post_lesson_skill_review_jobs
                SET state=?,failure_code=?,processed_students=total_students,
                    finished_at=now(),worker_id=NULL,lease_until=NULL,updated_at=now()
                WHERE class_id=? AND worker_id=? AND state='RUNNING'
                """,errors!=null&&errors>0?"PARTIAL":"DONE",
                    errors!=null&&errors>0?"SOME_PUPILS_SKIPPED":null,
                    job.classId(),workerId);
        });
        LOG.info("Skill review complete class={}",job.classId());
    }

    private StudentResult review(Job job,UUID studentId)throws Exception {
        return review(job,studentId,"");
    }

    private StudentResult review(Job job,UUID studentId,String focus)throws Exception {
        if(!users.existsByIdAndTeacherIdAndRoleAndStatusAndArchivedFalse(
                studentId,job.teacherId(),Role.STUDENT,UserStatus.ACTIVE))
            return new StudentResult("ERROR",null,"STUDENT_NO_LONGER_ASSIGNED",List.of());
        User student=users.findById(studentId).orElseThrow();
        if(student.getGrade()==null)
            return new StudentResult("NO_BOARD",null,"STUDENT_GRADE_UNSET",List.of());
        var matches=boards.list().stream().filter(board->board.grade()==student.getGrade()).toList();
        // Multiple programs for the same grade are ambiguous; do not silently
        // assign the wrong school curriculum to a pupil.
        if(matches.size()!=1)
            return new StudentResult("NO_BOARD",null,
                    matches.isEmpty()?"GRADE_BOARD_NOT_FOUND":"GRADE_BOARD_AMBIGUOUS",List.of());
        SkillBoardService.Snapshot board=boards.get(matches.get(0).id());
        List<SkillBoardService.Node> allowed=board.data().nodes().stream()
                .filter(node->"skill".equals(node.kind()) && !node.archived()
                        && (node.schoolTypes()==null || node.schoolTypes().isEmpty()
                        || node.schoolTypes().contains(student.getSchoolType())))
                .toList();
        if(allowed.isEmpty())return new StudentResult("NO_BOARD",board.id(),"NO_MATCHING_SKILLS",List.of());

        String personal=PersonalBoard.targetIdFor(studentId);
        String workbook=PersonalBoard.workbookTargetIdFor(studentId);
        // The PDF is teacher-editable. Its mere presence cannot prove who wrote
        // the solution. Only authenticated pupil strokes on a specific page
        // are a valid writing source. Do NOT infer writing from a sheet upload.
        Set<String> pupilInk=verifiedPupilInkPages(job.classId(),studentId,personal,workbook);
        String transcript=attributedTranscript(job,studentId);
        boolean hasSpeech=transcript.lines().anyMatch(line->line.startsWith("STUDENT [t="));
        List<PostLessonSkillAnalysisService.SourcePdf> files=new ArrayList<>();
        jdbc.query("""
            SELECT board_id,pdf FROM completed_lesson_documents
            WHERE class_id=? AND teacher_id=? AND board_id IN (?,?)
            ORDER BY CASE WHEN board_id=? THEN 0 ELSE 1 END,updated_at DESC
            """,rs->{
                if(files.size()>=MAX_PDFS)return;
                byte[] pdf=rs.getBytes("pdf");
                if(pdf!=null && pdf.length<=8_000_000 && pdf.length>=5)
                    files.add(new PostLessonSkillAnalysisService.SourcePdf(rs.getString("board_id"),pdf));
            },job.classId(),job.teacherId(),workbook,personal,workbook);
        if(pupilInk.isEmpty() && !hasSpeech)
            return new StudentResult("NO_EVIDENCE",board.id(),"NO_PUPIL_WORK_OR_SPEECH",
                    List.of(),files.size(),pupilInk.size(),hasSpeech,"");
        if(files.isEmpty() && !hasSpeech)
            return new StudentResult("NO_EVIDENCE",board.id(),"ANNOTATED_PDF_NOT_SAVED",
                    List.of(),0,pupilInk.size(),false,"");

        StringBuilder notes=new StringBuilder();
        preparations.findByTeacherIdAndEventId(job.teacherId(),job.eventId()).ifPresent(p->{
            notes.append("Covered material: ").append(Objects.toString(p.getCoveredMaterial(),"")).append('\n');
            notes.append("Lesson plan: ").append(Objects.toString(p.getLessonPlan(),"")).append('\n');
            notes.append("Difficulties noted: ").append(Objects.toString(p.getDifficulties(),""));
        });
        var result=analyzer.analyzeWithSummary(
                student.getFullName(),student.getGrade(),student.getSchoolType(),
                allowed,notes.toString(),transcript,files,pupilInk,focus,
                lessonTimeline(job,studentId,personal,workbook));
        var proposals=result.observations();
        return new StudentResult(proposals.isEmpty()?"NO_EVIDENCE":"RECORDED",
                board.id(),proposals.isEmpty()?"NO_CONFIRMED_SKILL_EVIDENCE":"",proposals,
                files.size(),pupilInk.size(),hasSpeech,result.lessonSummary());
    }

    /** Exact board and 1-based PDF page, constrained to the current pupil's ink. */
    private Set<String> verifiedPupilInkPages(UUID classId,UUID pupil,String personal,String workbook){
        List<String> locations=jdbc.query("""
            SELECT DISTINCT doc.target_id,doc.page_index
            FROM online_class_annotation_events ev
            JOIN online_class_annotation_documents doc ON doc.id=ev.document_id
            WHERE doc.class_id=? AND doc.target_type='WHITEBOARD'
              AND doc.target_id IN (?,?) AND ev.actor_id=?
              AND ev.operation_type IN ('ADD','UPDATE')
              AND doc.page_index >= 0 AND doc.page_index < 40
            """,(rs,i)->rs.getString("target_id")+"#"+(rs.getInt("page_index")+1),
            classId,personal,workbook,pupil);
        return Set.copyOf(locations);
    }

    /** One second of marks by one writer on one page, measured from the lesson start. */
    record InkSecond(boolean teacher,String board,int page,long second,int strokes) {}

    private PostLessonSkillAnalysisService.LessonTimeline lessonTimeline(
            Job job,UUID pupil,String personal,String workbook) {
        // Put ink on the transcript's own clock. Live segments are stored a few
        // seconds after they end, so created_at minus end_ms gives that clock's
        // origin; older or resumed lessons do not always count from the room's
        // start. A transcript attached afterwards arrives all at once, so its
        // origin is unknown and the room's actual start is used instead.
        List<InkSecond> ink=jdbc.query("""
            WITH clock AS (
                SELECT CASE WHEN count(*)>=2 AND max(end_ms)>min(end_ms)
                         AND EXTRACT(EPOCH FROM max(created_at)-min(created_at))
                             >= 0.5*(max(end_ms)-min(end_ms))/1000.0
                       THEN percentile_cont(0.5) WITHIN GROUP
                            (ORDER BY EXTRACT(EPOCH FROM created_at)-end_ms/1000.0)
                       END AS origin
                FROM online_class_transcript_segments WHERE class_id=?
            )
            SELECT ev.actor_id=? AS by_teacher,doc.target_id,doc.page_index,
                   GREATEST(0,FLOOR(EXTRACT(EPOCH FROM ev.created_at)-COALESCE(
                       (SELECT origin FROM clock),
                       EXTRACT(EPOCH FROM COALESCE(c.actual_start_at,c.created_at)))))::bigint AS second,
                   count(*) FILTER (WHERE ev.operation_type='ADD')::int AS strokes
            FROM online_class_annotation_events ev
            JOIN online_class_annotation_documents doc ON doc.id=ev.document_id
            JOIN online_classes c ON c.id=doc.class_id
            WHERE doc.class_id=? AND doc.target_type='WHITEBOARD'
              AND doc.target_id IN (?,?) AND ev.actor_id IN (?,?)
              AND ev.operation_type IN ('ADD','UPDATE')
              AND doc.page_index >= 0 AND doc.page_index < 40
            GROUP BY 1,2,3,4
            ORDER BY 4,2,3,1
            """,(rs,i)->new InkSecond(rs.getBoolean("by_teacher"),rs.getString("target_id"),
                    rs.getInt("page_index")+1,rs.getLong("second"),rs.getInt("strokes")),
            job.classId(),job.teacherId(),job.classId(),personal,workbook,pupil,job.teacherId());
        List<String> classmates=jdbc.query("""
            SELECT DISTINCT u.full_name
            FROM online_class_participants p JOIN users u ON u.id=p.user_id
            WHERE p.class_id=? AND p.class_role='STUDENT' AND p.user_id<>?
              AND p.first_joined_at IS NOT NULL
            """,(rs,i)->firstName(rs.getString("full_name")),job.classId(),pupil);
        return new PostLessonSkillAnalysisService.LessonTimeline(writingTimeline(ink),classmates);
    }

    static String firstName(String fullName) {
        String name=Objects.toString(fullName,"").strip();
        int space=name.indexOf(' ');
        return space<0?name:name.substring(0,space);
    }

    /**
     * Merge seconds into writing bursts per writer and page. A burst ends after
     * a pause longer than {@link #WRITING_BURST_GAP_SECONDS}.
     */
    static String writingTimeline(List<InkSecond> seconds) {
        final class Burst {
            final String label; final long from; long to; int strokes;
            Burst(String label,InkSecond first){this.label=label;from=first.second();to=from;strokes=first.strokes();}
        }
        Map<String,Burst> latest=new LinkedHashMap<>();
        List<Burst> bursts=new ArrayList<>();
        for(InkSecond ink:seconds.stream()
                .sorted(java.util.Comparator.comparingLong(InkSecond::second)).toList()) {
            String label=(ink.teacher()?"TEACHER wrote on this pupil's board ":"PUPIL wrote ")
                    +ink.board()+"#"+ink.page();
            Burst burst=latest.get(label);
            if(burst!=null && ink.second()-burst.to<=WRITING_BURST_GAP_SECONDS) {
                burst.to=ink.second();
                burst.strokes+=ink.strokes();
            } else {
                burst=new Burst(label,ink);
                latest.put(label,burst);
                bursts.add(burst);
            }
        }
        StringBuilder text=new StringBuilder();
        for(int i=0;i<bursts.size();i++) {
            if(i==MAX_WRITING_LINES) {
                text.append("(later writing omitted)\n");
                break;
            }
            Burst burst=bursts.get(i);
            text.append("t=").append(burst.from).append("s-").append(burst.to).append("s ")
                .append(burst.label).append(" (").append(burst.strokes).append(" strokes)\n");
        }
        return text.toString();
    }

    private String attributedTranscript(Job job,UUID pupil) {
        StringBuilder result=new StringBuilder();
        boolean[] tooLong={false};
        jdbc.query("""
            SELECT user_id,start_ms,text FROM online_class_transcript_segments
            WHERE class_id=? ORDER BY start_ms,id
            """,rs->{
                UUID speaker=rs.getObject("user_id",UUID.class);
                if(!pupil.equals(speaker)&&!job.teacherId().equals(speaker))return;
                String text=Objects.toString(rs.getString("text"),"").replaceAll("[\\r\\n]+"," ").strip();
                if(text.isEmpty() || tooLong[0])return;
                String who=pupil.equals(speaker)?"STUDENT":"TEACHER";
                String label=who+" [t="+rs.getLong("start_ms")/1000+"s]: ";
                if(result.length()+label.length()+text.length()+1 > MAX_ATTRIBUTED_TRANSCRIPT_CHARS) {
                    tooLong[0]=true;
                    return;
                }
                result.append(label).append(text).append('\n');
            },job.classId());
        if(tooLong[0]) throw new IllegalStateException("SKILL_REVIEW_TRANSCRIPT_TOO_LONG");
        return result.toString();
    }

    private void commitPupil(Job job,UUID pupil,StudentResult result) {
        Integer owned=jdbc.queryForObject("""
            SELECT count(*) FROM post_lesson_skill_review_jobs
            WHERE class_id=? AND worker_id=? AND state='RUNNING' AND lease_until>now()
            """,Integer.class,job.classId(),workerId);
        if(owned==null || owned!=1)throw new IllegalStateException("SKILL_REVIEW_WORKER_LEASE_LOST");
        AuthenticatedUser teacher=new AuthenticatedUser(job.teacherId(),null,Role.TEACHER);
        int updates=0;
        if(result.boardId()!=null && !result.proposals().isEmpty()){
            // Several observations of one skill in a lesson build on each other.
            Map<String,Integer> before=new java.util.HashMap<>(mastery.get(result.boardId(),pupil,teacher).mastery());
            for(var candidate:result.proposals()){
                Integer previous=before.get(candidate.skillId());
                Integer next=masteryAfter(previous,candidate);
                if(next!=null && next.equals(previous))next=null;
                String key=evidenceKey(job.classId(),candidate.skillId(),ANALYSIS_VERSION);
                UUID replaced=replacedEvidence(result.boardId(),pupil,job.classId(),candidate.skillId());
                String verifiedSource="STUDENT_SPEECH".equals(candidate.origin())
                        ? "student-speech"
                        : candidate.sourceBoardId()+"#"+candidate.pageNumber();
                var observation=new SkillEvidenceService.Observation(candidate.skillId(),"LESSON",
                        job.classId()+":"+verifiedSource,candidate.autonomy(),candidate.explanation(),
                        candidate.excerpt(),Instant.now(),next,replaced,
                        replaced==null?null:"Урок пересчитан с учётом времени записи",key);
                evidence.record(result.boardId(),pupil,observation,teacher);
                if(next!=null){updates++;before.put(candidate.skillId(),next);}
            }
        }
        jdbc.update("""
            INSERT INTO post_lesson_skill_review_students
                (class_id,student_id,board_id,state,observations,mastery_updates,detail,
                 lesson_summary,analysis_version)
            VALUES (?,?,?,?,?,?,?,?,?)
            ON CONFLICT(class_id,student_id) DO UPDATE SET
                board_id=EXCLUDED.board_id,state=EXCLUDED.state,
                observations=EXCLUDED.observations,mastery_updates=EXCLUDED.mastery_updates,
                detail=EXCLUDED.detail,analysis_version=EXCLUDED.analysis_version,
                lesson_summary=COALESCE(EXCLUDED.lesson_summary,post_lesson_skill_review_students.lesson_summary),
                updated_at=now()
            WHERE post_lesson_skill_review_students.analysis_version<EXCLUDED.analysis_version
            """,job.classId(),pupil,result.boardId(),result.state(),
                result.proposals().size(),updates,result.detail(),
                result.lessonSummary().isBlank()?null:result.lessonSummary(),ANALYSIS_VERSION);
        jdbc.update("""
            UPDATE post_lesson_skill_review_jobs
            SET processed_students=(SELECT count(*) FROM post_lesson_skill_review_students
                                    WHERE class_id=? AND analysis_version>=?),
                lease_until=now()+INTERVAL '15 minutes',updated_at=now()
            WHERE class_id=? AND worker_id=? AND state='RUNNING'
            """,job.classId(),ANALYSIS_VERSION,job.classId(),workerId);
    }

    /** Version 1 keys stay as they were so old rows are still found and replaced. */
    static String evidenceKey(UUID classId,String skillId,int version) {
        return (version<=1?"post-lesson:":"post-lesson-v"+version+":")+classId+":"+skillId;
    }

    /** The earlier automatic observation of this lesson and skill, if still current. */
    private UUID replacedEvidence(String boardId,UUID pupil,UUID classId,String skillId) {
        List<String> olderKeys=new ArrayList<>();
        for(int version=1;version<ANALYSIS_VERSION;version++)olderKeys.add(evidenceKey(classId,skillId,version));
        return jdbc.query("""
            SELECT ev.id FROM student_skill_evidence ev
            WHERE ev.student_id=? AND ev.board_id=? AND ev.skill_id=?
              AND ev.idempotency_key = ANY(?)
              AND NOT EXISTS (SELECT 1 FROM student_skill_evidence newer WHERE newer.supersedes_id=ev.id)
            ORDER BY ev.recorded_at DESC LIMIT 1
            """,(rs,i)->rs.getObject("id",UUID.class),pupil,boardId,skillId,
                olderKeys.toArray(String[]::new)).stream().findFirst().orElse(null);
    }

    /** Never infer 100% mastery or lower a score on one mistake. See {@link com.mcschool.flashcard.skills.SkillProgressRule}. */
    static Integer masteryAfter(Integer previous,PostLessonSkillAnalysisService.Observation proposal) {
        return com.mcschool.flashcard.skills.SkillProgressRule.next(previous,proposal.autonomy(),proposal.correctness());
    }

    /** Only a fixed error identifier may be persisted/logged; never transcript or API output. */
    static String safeFailureCode(Exception failure) {
        String message = Objects.toString(failure.getMessage(), "");
        if (message.matches("SKILL_REVIEW_AI_(?:HTTP_[0-9]{3}|OUTPUT_LIMIT|INCOMPLETE|EMPTY_RESPONSE|RESPONSE_TOO_LARGE)")
                || message.equals("SKILL_REVIEW_AI_UNAVAILABLE")
                || message.equals("SKILL_REVIEW_TRANSCRIPT_TOO_LONG"))
            return message;
        return "ANALYSIS_OR_STORAGE_FAILED";
    }

    private void fail(Job job,Exception failure) {
        String code=safeFailureCode(failure);
        LOG.warn("Skill review job class={} failed attempt={} code={} type={}",
                job.classId(),job.attempts(),code,failure.getClass().getSimpleName());
        try {
            tx.executeWithoutResult(st->jdbc.update("""
                UPDATE post_lesson_skill_review_jobs
                SET state=?,failure_code=?,worker_id=NULL,lease_until=NULL,
                    updated_at=now(),finished_at=CASE WHEN ?>=? THEN now() ELSE NULL END
                WHERE class_id=? AND worker_id=? AND state='RUNNING'
                """,job.attempts()>=MAX_ATTEMPTS?"FAILED":"QUEUED",
                    code,job.attempts(),MAX_ATTEMPTS,
                    job.classId(),workerId));
        } catch(RuntimeException persistenceFailure) {
            LOG.warn("Could not persist skill-review failure class={}",job.classId());
        }
    }

    @PreDestroy
    void close() {worker.shutdownNow();}
}
