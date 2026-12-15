package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.lessons.dto.GroupLessonResponse;
import com.mcschool.flashcard.notifications.ExpoPushService;
import com.mcschool.flashcard.notifications.NativePushDevices;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import jakarta.annotation.PreDestroy;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;

/**
 * Backward-compatible service name/API. Automatic preparation is now exclusively
 * per teacher + occurrence + pupil. Shared PDFs and manual personal PDFs are never overwritten.
 */
@Service
public class OwnerSameDayWorkbookService {
    private static final Logger LOG = LoggerFactory.getLogger(OwnerSameDayWorkbookService.class);
    private static final ZoneId BERLIN = ZoneId.of("Europe/Berlin");
    private static final LocalTime START_AT = LocalTime.of(9, 0);
    private static final int MAX_PARALLEL = 2;
    static final int ASSESSMENT_LOOKAHEAD_DAYS = 14;

    private final JdbcTemplate db;
    private final UserRepository users;
    private final GoogleCalendarLessonService lessons;
    private final LessonParticipantsService participants;
    private final PersonalLessonWorkbookRepository workbooks;
    private final PersonalLessonAnswersRepository answers;
    private final AiLessonPilotService evidence;
    private final WorkbookContentService content;
    private final OwnerWorkbookPdfRenderService renderer;
    private final MorningPersonalWorkbookPublisher publisher;
    private final NativePushDevices devices;
    private final ExpoPushService push;

    private final ExecutorService worker = Executors.newFixedThreadPool(MAX_PARALLEL, r -> {
        Thread thread = new Thread(r, "morning-personal-workbooks");
        thread.setDaemon(true);
        return thread;
    });
    private final Set<JobKey> dispatched = ConcurrentHashMap.newKeySet();

    @Value("${app.owner-morning-workbook.enabled:false}")
    private boolean enabled;

    static final String NO_PUPIL_CONTEXT = "NO_PUPIL_CONTEXT";
    static final String AUTO_DISABLED = "AUTO_DISABLED";
    private static final String SETTLED_MESSAGE = "Персональные тетради подготовлены. Ученикам без контекста "
            + "или с выключенной автогенерацией тетрадь не создавалась.";
    private final MorningWorkbookSettingsService settings;
    private final SchoolAssessmentService assessments;
    private final SchoolAssessmentSkillService assessmentSkills;

    private record JobKey(UUID teacher, String event, UUID student) {}
    private record Candidate(AuthenticatedUser teacher, GroupLessonResponse lesson) {}

    public OwnerSameDayWorkbookService(JdbcTemplate db, UserRepository users,
            GoogleCalendarLessonService lessons, LessonParticipantsService participants,
            PersonalLessonWorkbookRepository workbooks, PersonalLessonAnswersRepository answers,
            AiLessonPilotService evidence, WorkbookContentService content,
            OwnerWorkbookPdfRenderService renderer, MorningPersonalWorkbookPublisher publisher,
            NativePushDevices devices, ExpoPushService push, MorningWorkbookSettingsService settings,
            SchoolAssessmentService assessments, SchoolAssessmentSkillService assessmentSkills) {
        this.db = db;
        this.users = users;
        this.lessons = lessons;
        this.participants = participants;
        this.workbooks = workbooks;
        this.answers = answers;
        this.evidence = evidence;
        this.content = content;
        this.renderer = renderer;
        this.publisher = publisher;
        this.devices = devices;
        this.push = push;
        this.settings = settings;
        this.assessments = assessments;
        this.assessmentSkills = assessmentSkills;
    }

    /** 09:00 Berlin and every minute afterwards, including newly scheduled lessons today. */
    @Scheduled(cron = "0 * * * * *", zone = "Europe/Berlin")
    public void scanToday() {
        if (!enabled || LocalTime.now(BERLIN).isBefore(START_AT)) return;
        LocalDate today = LocalDate.now(BERLIN);
        db.update("""
            UPDATE morning_personal_workbook_jobs SET state='QUEUED', claim_id=NULL, updated_at=now()
            WHERE lesson_date=? AND state='RUNNING' AND updated_at < now() - INTERVAL '30 minutes'
            """, today);
        db.update("""
            UPDATE morning_personal_workbook_jobs SET state='QUEUED', error_code=NULL, claim_id=NULL, updated_at=now()
            WHERE lesson_date=? AND state='FAILED' AND attempts < 4
              AND updated_at < now() - INTERVAL '2 minutes'
            """, today);
        List<Candidate> candidates = new ArrayList<>();
        for (User teacher : users.findAllByRoleAndStatusAndArchivedFalseOrderByFullNameAsc(Role.TEACHER, UserStatus.ACTIVE)) {
            AuthenticatedUser actor = actor(teacher);
            try {
                for (GroupLessonResponse lesson : lessons.listSavedGroupLessons(actor))
                    if (eligible(actor, lesson)) candidates.add(new Candidate(actor, lesson));
            } catch (RuntimeException ex) {
                LOG.warn("Morning workbook schedule read failed teacher={} type={}", actor.id(), ex.getClass().getSimpleName());
            }
        }
        candidates.sort(Comparator.comparing(c -> c.lesson().startsAt()));
        for (Candidate candidate : candidates) {
            try { enqueue(candidate.teacher(), candidate.lesson(), false); }
            catch (RuntimeException ex) {
                LOG.warn("Morning personal workbook scan failed event={} type={}", candidate.lesson().eventId(), ex.getClass().getSimpleName());
            }
        }
    }

    public Map<String, Object> createNow(AuthenticatedUser actor, String eventId) {
        requireTeacher(actor);
        if (!enabled) throw new IllegalStateException("Morning workbook preparation is disabled");
        GroupLessonResponse lesson = findLesson(actor, eventId)
                .orElseThrow(() -> new IllegalArgumentException("Lesson not found"));
        if (!eligible(actor, lesson)) return Map.of("enabled", true, "eventId", eventId, "state", "NOT_ELIGIBLE");
        return enqueue(actor, lesson, true);
    }

    public Map<String, Object> status(AuthenticatedUser actor, String eventId) {
        requireTeacher(actor);
        GroupLessonResponse lesson = findLesson(actor, eventId)
                .orElseThrow(() -> new IllegalArgumentException("Lesson not found"));
        return summarize(actor, lesson);
    }

    private Map<String, Object> enqueue(AuthenticatedUser teacher, GroupLessonResponse lesson, boolean manualRetry) {
        List<User> roster = participants.students(teacher.id(), lesson.eventId());
        Set<UUID> protectedStudents = protectedStudents(teacher, lesson.eventId());
        Set<UUID> autoDisabled = settings.autoDisabled(roster.stream().map(User::getId).toList());
        LocalDate date = lesson.startsAt().atZone(BERLIN).toLocalDate();
        for (User student : roster) {
            UUID studentId = student.getId();
            if (protectedStudents.contains(studentId)) continue;
            // The teacher switched the automatic workbook off for this pupil: the scan creates no job.
            if (!manualRetry && autoDisabled.contains(studentId)) continue;
            db.update("""
                INSERT INTO morning_personal_workbook_jobs(teacher_id,event_id,student_id,lesson_date,state,manual)
                VALUES (?,?,?,?,'QUEUED',?)
                ON CONFLICT (teacher_id,event_id,student_id) DO UPDATE
                SET lesson_date=EXCLUDED.lesson_date,state='QUEUED',attempts=0,manual=EXCLUDED.manual,
                    draft_id=NULL,claim_id=NULL,error_code=NULL,updated_at=now()
                WHERE morning_personal_workbook_jobs.lesson_date <> EXCLUDED.lesson_date
                  AND morning_personal_workbook_jobs.state <> 'RUNNING'
                """, teacher.id(), lesson.eventId(), studentId, date, manualRetry);
            if (manualRetry) db.update("""
                UPDATE morning_personal_workbook_jobs SET state='QUEUED',attempts=0,claim_id=NULL,error_code=NULL,manual=TRUE,updated_at=now()
                WHERE teacher_id=? AND event_id=? AND student_id=? AND state IN ('FAILED','SKIPPED')
                """, teacher.id(), lesson.eventId(), studentId);
            if (manualRetry) db.update("""
                UPDATE morning_personal_workbook_jobs SET manual=TRUE,updated_at=now()
                WHERE teacher_id=? AND event_id=? AND student_id=? AND state='QUEUED'
                """, teacher.id(), lesson.eventId(), studentId);
            // Switched back on the same day: the job skipped earlier for that reason runs again.
            if (!manualRetry) db.update("""
                UPDATE morning_personal_workbook_jobs SET state='QUEUED',attempts=0,claim_id=NULL,error_code=NULL,updated_at=now()
                WHERE teacher_id=? AND event_id=? AND student_id=? AND state='SKIPPED' AND error_code=?
                """, teacher.id(), lesson.eventId(), studentId, AUTO_DISABLED);
            var states = db.queryForList("""
                SELECT state FROM morning_personal_workbook_jobs WHERE teacher_id=? AND event_id=? AND student_id=?
                """, String.class, teacher.id(), lesson.eventId(), studentId);
            if (!states.isEmpty() && "QUEUED".equals(states.get(0)))
                dispatch(new JobKey(teacher.id(), lesson.eventId(), studentId));
        }
        return summarize(teacher, lesson);
    }

    private synchronized void dispatch(JobKey key) {
        if (dispatched.size() >= MAX_PARALLEL || !dispatched.add(key)) return;
        try {
            worker.submit(() -> {
                try { run(key); }
                finally { dispatched.remove(key); }
            });
        } catch (RuntimeException failure) { dispatched.remove(key); throw failure; }
    }

    private void run(JobKey job) {
        UUID claim = UUID.randomUUID();
        if (db.update("""
            UPDATE morning_personal_workbook_jobs
            SET state='RUNNING',claim_id=?,attempts=attempts+1,updated_at=now()
            WHERE teacher_id=? AND event_id=? AND student_id=? AND state='QUEUED'
            """, claim, job.teacher(), job.event(), job.student()) != 1) return;
        try {
            User teacher = users.findById(job.teacher()).orElse(null);
            if (teacher == null || teacher.isArchived() || teacher.getRole() != Role.TEACHER
                    || teacher.getStatus() != UserStatus.ACTIVE) {
                finish(job, claim, "SKIPPED", "TEACHER_NOT_ACTIVE");
                return;
            }
            AuthenticatedUser actor = actor(teacher);
            GroupLessonResponse lesson = findLesson(actor, job.event()).orElse(null);
            if (lesson == null || !eligible(actor, lesson) || !participants.includes(actor.id(), job.event(), job.student())
                    || protectedStudents(actor, job.event()).contains(job.student())) {
                finish(job, claim, "SKIPPED", null);
                return;
            }

            Boolean manual = db.queryForObject("""
                SELECT manual FROM morning_personal_workbook_jobs
                WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=?
                """, Boolean.class, job.teacher(), job.event(), job.student(), claim);
            if (!Boolean.TRUE.equals(manual) && settings.autoDisabled(List.of(job.student())).contains(job.student())) {
                finish(job, claim, "SKIPPED", AUTO_DISABLED);
                if (allSettled(actor, lesson)) notifyTeacher(teacher, job.event(), "Тетради готовы", SETTLED_MESSAGE);
                return;
            }

            // Reuse a successfully rendered private draft on a transient publication failure.
            UUID draftId = db.queryForObject("""
                SELECT draft_id FROM morning_personal_workbook_jobs
                WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=?
                """, UUID.class, job.teacher(), job.event(), job.student(), claim);
            if (draftId == null) {
                Map<String, Object> context = new LinkedHashMap<>(
                        evidence.personalWorkbookGenerationContext(actor, job.event(), job.student()));
                LocalDate lessonDate = lesson.startsAt().atZone(BERLIN).toLocalDate();
                var upcoming = selectUpcomingAssessments(assessments.list(actor, actor.id()),
                        actor.id(), job.student(), lessonDate);
                var focus = new ArrayList<Map<String, Object>>();
                for (var exam : upcoming) {
                    var item = new LinkedHashMap<String, Object>();
                    item.put("assessmentId", exam.id().toString());
                    item.put("examDate", exam.examDate().toString());
                    item.put("daysUntilExam", java.time.temporal.ChronoUnit.DAYS.between(lessonDate, exam.examDate()));
                    item.put("title", exam.title());
                    item.put("kind", exam.kind());
                    item.put("topics", exam.topics());
                    item.put("notes", exam.notes());
                    item.put("sourceType", exam.sourceType());
                    item.put("confirmationStatus", exam.confirmationStatus());
                    item.put("readiness", assessmentSkills.readiness(actor, exam.id()));
                    focus.add(item);
                }
                boolean examFocus = !focus.isEmpty();
                if (examFocus) {
                    context.put("schoolAssessmentFocus", focus);
                    context.put("monthlyPlanPriority", "Nearest upcoming assessment topics take priority. "
                            + "Individual/group plans are compatible background only.");
                    LOG.info("Morning workbook assessment priority event={} student={} exams={} firstDate={}",
                            job.event(), job.student(), focus.size(), upcoming.get(0).examDate());
                }
                // A documented upcoming assessment is sufficient learning context.
                if (!examFocus && !AiLessonPilotService.hasPupilLearningContext(context)) {
                    LOG.info("Morning personal workbook skipped without pupil context teacher={} event={} student={}",
                            job.teacher(), job.event(), job.student());
                    finish(job, claim, "SKIPPED", NO_PUPIL_CONTEXT);
                    if (allSettled(actor, lesson)) notifyTeacher(teacher, job.event(), "Тетради готовы",
                            SETTLED_MESSAGE);
                    return;
                }
                String instruction = morningInstruction(examFocus);
                WorkbookContentService.Content generated = content.generate(context, instruction);
                Map<String, Object> result;
                try {
                    result = renderer.create(actor, job.event(), generated.lessonJson(), generated.lessonPlan(), generated.difficulties());
                } catch (IllegalArgumentException firstFailure) {
                    if (!isRepairableLayoutFailure(firstFailure)) throw firstFailure;
                    generated = content.generate(context, instruction + """
                        The previous workbook failed A4 layout QA. Generate a new complete document with at most
                        one independent exercise and three short calculation rows per pupil page, maximum 60 characters
                        per TeX expression, no side-by-side math, and at most three short solution items per teacher page.
                        Keep the same plan, topics, duration, separate answers and mandatory math QA.
                        """);
                    result = renderer.create(actor, job.event(), generated.lessonJson(), generated.lessonPlan(), generated.difficulties());
                }
                draftId = UUID.fromString(String.valueOf(result.get("draftId")));
                if (db.update("""
                    UPDATE morning_personal_workbook_jobs SET draft_id=?,updated_at=now()
                    WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
                    """, draftId, job.teacher(), job.event(), job.student(), claim) != 1) return;
            }
            if (!publisher.publish(actor, job.event(), job.student(), claim, draftId)) {
                finish(job, claim, "SKIPPED", null);
                return;
            }
            LOG.info("Morning personal workbook ready teacher={} event={} student={}", job.teacher(), job.event(), job.student());
            // Notify once after the last pupil's personal pair is ready, not once per page.
            if (allReady(actor, lesson)) notifyTeacher(teacher, job.event(), "Тетради готовы",
                    "Персональные тетради и ответы для всех участников урока подготовлены.");
            else if (allSettled(actor, lesson)) notifyTeacher(teacher, job.event(), "Тетради готовы",
                    SETTLED_MESSAGE);
        } catch (Exception ex) {
            if (Thread.currentThread().isInterrupted() || interrupted(ex)) {
                db.update("""
                    UPDATE morning_personal_workbook_jobs SET state='QUEUED',claim_id=NULL,
                      attempts=GREATEST(attempts-1,0),error_code=NULL,updated_at=now()
                    WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
                    """, job.teacher(), job.event(), job.student(), claim);
                Thread.currentThread().interrupt();
                return;
            }
            String code = isRepairableLayoutFailure(ex) ? "WORKBOOK_LAYOUT_QA"
                    : "MONTHLY_PLAN_DOCUMENT_UNREADABLE".equals(ex.getMessage()) ? "MONTHLY_PLAN_DOCUMENT_UNREADABLE"
                    : "PERSONAL_MATERIAL_ALREADY_ATTACHED".equals(ex.getMessage()) ? "PERSONAL_MATERIAL_ALREADY_ATTACHED"
                    : ex.getClass().getSimpleName();
            LOG.warn("Morning workbook failed teacher={} event={} student={} code={}", job.teacher(), job.event(), job.student(), code);
            finish(job, claim, "PERSONAL_MATERIAL_ALREADY_ATTACHED".equals(code) ? "SKIPPED" : "FAILED", code);
            Integer attempts = db.queryForObject("""
                SELECT attempts FROM morning_personal_workbook_jobs WHERE teacher_id=? AND event_id=? AND student_id=?
                """, Integer.class, job.teacher(), job.event(), job.student());
            if (attempts != null && attempts >= 4 && !"PERSONAL_MATERIAL_ALREADY_ATTACHED".equals(code))
                users.findById(job.teacher()).ifPresent(t -> notifyTeacher(t, job.event(), "Ошибка подготовки тетради",
                        "Не удалось автоматически подготовить одну из персональных тетрадей. Откройте урок."));
        }
    }

    /** Only this teacher's pupil and the nearest dated assessment with known topics. */
    static List<SchoolAssessmentService.Assessment> selectUpcomingAssessments(
            List<SchoolAssessmentService.Assessment> all, UUID teacherId, UUID studentId, LocalDate lessonDate) {
        var eligible = all.stream()
                .filter(a -> teacherId.equals(a.teacherId()) && studentId.equals(a.studentId()))
                .filter(a -> a.examDate() != null && !a.examDate().isBefore(lessonDate)
                        && !a.examDate().isAfter(lessonDate.plusDays(ASSESSMENT_LOOKAHEAD_DAYS)))
                .filter(a -> a.topics() != null && a.topics().stream().anyMatch(topic -> topic != null && !topic.isBlank()))
                .sorted(Comparator.comparing(SchoolAssessmentService.Assessment::examDate)
                        .thenComparing(SchoolAssessmentService.Assessment::id))
                .toList();
        if (eligible.isEmpty()) return List.of();
        LocalDate nearest = eligible.get(0).examDate();
        return eligible.stream().filter(a -> nearest.equals(a.examDate())).toList();
    }

    static String morningInstruction(boolean examFocus) {
        String common = """
            Create ONE personal mathematics workbook in German for exactly the pupil specified in context.
            Use only this pupil's verified learning evidence. Never include other pupils' names, answers,
            scores or private information. Match calendarDurationMinutes and include a separate teacher-only
            answer PDF. Do not generate any common/group workbook.
            For geometry tasks provide faithful vector drawings using native geometry blocks
            {type:"geometry",figure:"triangle",vertices:[{label:"A",x:0,y:0},{label:"B",x:4,y:0},
            {label:"C",x:0,y:3}],unit:"cm",showSides:true,showAngles:false}.
            Replace the example coordinates with exact task data. Label the relevant sides and vertices.
            Never draw an impossible triangle as valid. For construction tasks provide an incomplete
            plan figure and blank workspace, not a finished construction.
            For one congruence task with two diagrams use a single stack containing the two diagrams
            in a grid and their exercise, so pagination keeps the drawings with their task.
            """;
        if (!examFocus) return common + """
            Use the pupil's individual monthly plan first, group monthly plan only when compatible,
            and verified previous lessons and submitted homework. If no monthly plan exists,
            prepare suitable learning and revision tasks from available evidence.
            """;
        return common + """
            EXAM PREPARATION PRIORITY: schoolAssessmentFocus contains the nearest dated school
            assessment(s), documented topics, and the CURRENT per-topic and linked-skill readiness.
            These topics override unrelated monthly plans, previous lesson topics, and ordinary
            repetition. Treat unconfirmed school requirements as provisional; do not invent missing
            requirements. Include every documented exam topic in the lesson plan and where feasible
            within the lesson duration a task or diagnostic for each.
            For a topic or linked skill with null percent, missing links, unmapped topics, or incomplete
            assessedCount/totalCount coverage, first diagnose independently without hints.
            Null means unknown, NOT zero or failure. For weak assessed skills (below 60%),
            prioritize a short independent attempt, targeted explanation and a new practice problem.
            For intermediate skills (60–79%) consolidate and transfer; for strong skills (80% or higher),
            use a brief independent check rather than repetitive easy exercises.
            If latest verified evidence conflicts with a stored percentage, use a diagnostic rather than
            inventing mastery or failure. Allocate most lesson time to weaker and unknown exam skills.
            Include assessment date, skill-based priorities and time allocation in the teacher lessonPlan
            and a separate solution for each exercise. Do not change mastery percentages or assign homework.
            """;
    }

    private void finish(JobKey job, UUID claim, String state, String error) {
        db.update("""
            UPDATE morning_personal_workbook_jobs SET state=?,error_code=?,claim_id=NULL,updated_at=now()
            WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
            """, state, error, job.teacher(), job.event(), job.student(), claim);
    }

    private Set<UUID> protectedStudents(AuthenticatedUser actor, String eventId) {
        Set<UUID> ids = new java.util.HashSet<>();
        workbooks.metadata(actor.id(), eventId).forEach(row -> ids.add(row.getStudentId()));
        answers.metadata(actor.id(), eventId).forEach(row -> ids.add(row.getStudentId()));
        return ids;
    }

    private Map<String, Object> summarize(AuthenticatedUser actor, GroupLessonResponse lesson) {
        String event = lesson.eventId();
        List<UUID> roster = participants.students(actor.id(), event).stream().map(User::getId).toList();
        Set<UUID> withWorkbook = new java.util.HashSet<>();
        Set<UUID> withAnswers = new java.util.HashSet<>();
        workbooks.metadata(actor.id(), event).forEach(row -> withWorkbook.add(row.getStudentId()));
        answers.metadata(actor.id(), event).forEach(row -> withAnswers.add(row.getStudentId()));
        Map<UUID, Map<String, Object>> jobs = new LinkedHashMap<>();
        for (var row : db.queryForList("""
            SELECT student_id,state,error_code FROM morning_personal_workbook_jobs WHERE teacher_id=? AND event_id=?
            """, actor.id(), event)) jobs.put((UUID) row.get("student_id"), row);
        Set<UUID> autoOff = settings.autoDisabled(roster);
        int ready = 0, partial = 0, running = 0, queued = 0, failed = 0, noContext = 0, disabled = 0;
        String error = null;
        for (UUID pupil : roster) {
            if (withWorkbook.contains(pupil) && withAnswers.contains(pupil)) { ready++; continue; }
            if (withWorkbook.contains(pupil) || withAnswers.contains(pupil)) { partial++; continue; }
            var row = jobs.get(pupil);
            if (row == null) { if (autoOff.contains(pupil)) disabled++; continue; }
            switch (String.valueOf(row.get("state"))) {
                case "RUNNING" -> running++;
                case "QUEUED" -> queued++;
                case "FAILED" -> { failed++; if (row.get("error_code") != null) error = String.valueOf(row.get("error_code")); }
                case "SKIPPED" -> {
                    if (NO_PUPIL_CONTEXT.equals(row.get("error_code"))) noContext++;
                    else if (AUTO_DISABLED.equals(row.get("error_code")) || autoOff.contains(pupil)) disabled++;
                }
                default -> { }
            }
        }
        String state = summaryState(roster.size(), ready, partial, running, queued, failed, noContext, disabled);
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("enabled", enabled);
        result.put("eventId", event);
        result.put("state", state);
        result.put("participants", roster.size());
        result.put("ready", ready);
        result.put("protectedPartial", partial);
        result.put("skippedNoContext", noContext);
        result.put("autoDisabled", disabled);
        if (error != null) result.put("errorCode", error);
        return result;
    }

    static String summaryState(int participants, int ready, int partial, int running, int queued, int failed,
            int noContext, int autoDisabled) {
        if (participants == 0) return "NOT_ELIGIBLE";
        if (ready == participants) return "SUCCEEDED";
        if (running > 0) return "RUNNING";
        if (queued > 0) return "QUEUED";
        if (failed > 0) return "FAILED";
        if (partial + ready == participants) return "ALREADY_ATTACHED";
        // Everyone else was skipped on purpose: no context, or the teacher switched it off.
        int skipped = noContext + autoDisabled;
        if (skipped > 0 && ready + partial + skipped == participants) {
            if (ready + partial > 0) return "PARTIAL_SKIPPED";
            return autoDisabled == 0 ? "NO_CONTEXT" : noContext == 0 ? "AUTO_DISABLED" : "SKIPPED";
        }
        return "NOT_STARTED";
    }

    /** Last job finished and at least one pupil got a workbook, the rest had no context. */
    private boolean allSettled(AuthenticatedUser actor, GroupLessonResponse lesson) {
        return "PARTIAL_SKIPPED".equals(summarize(actor, lesson).get("state"));
    }

    private boolean allReady(AuthenticatedUser actor, GroupLessonResponse lesson) {
        return "SUCCEEDED".equals(summarize(actor, lesson).get("state"));
    }

    private void notifyTeacher(User teacher, String event, String title, String message) {
        try {
            for (var device : devices.devicesFor(teacher.getId())) {
                try { push.send(device.token(), title, message, "/teacher/lessons/" + event); }
                catch (ExpoPushService.DeviceNotRegisteredException ex) { devices.disable(device.id()); }
                catch (RuntimeException ex) { LOG.warn("Morning native push failed event={} type={}", event, ex.getClass().getSimpleName()); }
            }
        } catch (RuntimeException ex) { LOG.warn("Morning notification failed event={} type={}", event, ex.getClass().getSimpleName()); }
    }

    private java.util.Optional<GroupLessonResponse> findLesson(AuthenticatedUser teacher, String event) {
        return lessons.listSavedGroupLessons(teacher).stream().filter(l -> event.equals(l.eventId())).findFirst();
    }

    static boolean eligibleAt(UUID teacherId, Instant lessonStart, Instant now, boolean hasTarget) {
        if (teacherId == null || lessonStart == null || !hasTarget) return false;
        var localNow = now.atZone(BERLIN);
        return !localNow.toLocalTime().isBefore(START_AT)
                && localNow.toLocalDate().equals(lessonStart.atZone(BERLIN).toLocalDate())
                && lessonStart.isAfter(now);
    }

    private boolean eligible(AuthenticatedUser actor, GroupLessonResponse lesson) {
        return enabled && eligibleAt(actor.id(), lesson.startsAt(), Instant.now(),
                lesson.participantStudentIds() != null && !lesson.participantStudentIds().isEmpty());
    }

    private void requireTeacher(AuthenticatedUser actor) {
        if (actor == null || actor.role() != Role.TEACHER
                || !users.existsByIdAndRoleAndStatusAndArchivedFalse(actor.id(), Role.TEACHER, UserStatus.ACTIVE))
            throw new org.springframework.web.server.ResponseStatusException(
                    org.springframework.http.HttpStatus.NOT_FOUND, "Preparation unavailable");
    }

    private AuthenticatedUser actor(User teacher) {
        return new AuthenticatedUser(teacher.getId(), teacher.getEmail(), teacher.getRole());
    }

    static boolean isRepairableLayoutFailure(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            String message = cause.getMessage();
            if (message != null && (message.contains("Layout QA failed")
                    || message.contains("A4 page packing exhausted")
                    || message.contains("diagram and its next task exceed one A4 page")
                    || message.contains("Generated PDF failed the mandatory layout check"))) return true;
        }
        return false;
    }

    private static boolean interrupted(Throwable error) {
        for (Throwable cause = error; cause != null; cause = cause.getCause()) {
            if (cause instanceof InterruptedException) return true;
            if (cause.getMessage() != null && cause.getMessage().contains("generation interrupted")) return true;
        }
        return false;
    }

    @PreDestroy public void close() { worker.shutdownNow(); }
}
