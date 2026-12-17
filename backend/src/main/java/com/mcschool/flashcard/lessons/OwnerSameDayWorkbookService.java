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
    /** Default and smallest number of numbered tasks in one lesson workbook. */
    static final int MIN_TASKS = 18;
    static final int MAX_TASKS = 40;
    static final int MAX_PROMPT = 4000;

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

    private record JobKey(UUID teacher, String event, UUID student) {}
    private record Candidate(AuthenticatedUser teacher, GroupLessonResponse lesson) {}

    public OwnerSameDayWorkbookService(JdbcTemplate db, UserRepository users,
            GoogleCalendarLessonService lessons, LessonParticipantsService participants,
            PersonalLessonWorkbookRepository workbooks, PersonalLessonAnswersRepository answers,
            AiLessonPilotService evidence, WorkbookContentService content,
            OwnerWorkbookPdfRenderService renderer, MorningPersonalWorkbookPublisher publisher,
            NativePushDevices devices, ExpoPushService push, MorningWorkbookSettingsService settings) {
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
    }

    /** 09:00 Berlin and every minute afterwards, including newly scheduled lessons today. */
    @Scheduled(cron = "0 * * * * *", zone = "Europe/Berlin")
    public void scanToday() {
        if (!enabled) return;
        resumeManualJobs();
        if (LocalTime.now(BERLIN).isBefore(START_AT)) return;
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

    /**
     * A workbook started by hand for a lesson on another day is dispatched once, in memory.
     * A restart (every deploy) or a full worker would leave it QUEUED until the lesson day.
     * Pick such jobs up again every minute, at any hour, and retry their failures like today's.
     */
    private void resumeManualJobs() {
        try {
            db.update("""
                UPDATE morning_personal_workbook_jobs SET state='QUEUED', claim_id=NULL, updated_at=now()
                WHERE manual AND state='RUNNING' AND updated_at < now() - INTERVAL '30 minutes'
                  AND updated_at > now() - INTERVAL '2 days'
                """);
            db.update("""
                UPDATE morning_personal_workbook_jobs SET state='QUEUED', error_code=NULL, claim_id=NULL, updated_at=now()
                WHERE manual AND state='FAILED' AND attempts < 4
                  AND updated_at < now() - INTERVAL '2 minutes' AND updated_at > now() - INTERVAL '2 days'
                """);
            for (Map<String, Object> row : db.queryForList("""
                SELECT teacher_id,event_id,student_id FROM morning_personal_workbook_jobs
                WHERE manual AND state='QUEUED' AND updated_at > now() - INTERVAL '2 days'
                ORDER BY updated_at LIMIT 20
                """)) {
                dispatch(new JobKey(UUID.fromString(String.valueOf(row.get("teacher_id"))),
                        String.valueOf(row.get("event_id")), UUID.fromString(String.valueOf(row.get("student_id")))));
            }
        } catch (RuntimeException ex) {
            LOG.warn("Manual workbook resume failed type={}", ex.getClass().getSimpleName());
        }
    }

    public Map<String, Object> createNow(AuthenticatedUser actor, String eventId) {
        return createNow(actor, eventId, null, null);
    }

    /** Started by the teacher from the lesson page: any upcoming lesson, with an optional prompt and task count. */
    public Map<String, Object> createNow(AuthenticatedUser actor, String eventId, String prompt, Integer tasks) {
        return createNow(actor, eventId, prompt, tasks, null);
    }

    /** As above, only for the chosen pupils of the lesson; null or empty means every pupil. */
    public Map<String, Object> createNow(AuthenticatedUser actor, String eventId, String prompt, Integer tasks,
            java.util.Collection<UUID> studentIds) {
        requireTeacher(actor);
        if (!enabled) throw new IllegalStateException("Morning workbook preparation is disabled");
        GroupLessonResponse lesson = findLesson(actor, eventId)
                .orElseThrow(() -> new IllegalArgumentException("Lesson not found"));
        if (!manualEligible(actor, lesson)) return Map.of("enabled", true, "eventId", eventId, "state", "NOT_ELIGIBLE");
        String cleanPrompt = prompt == null || prompt.isBlank() ? null : prompt.strip();
        if (cleanPrompt != null && cleanPrompt.length() > MAX_PROMPT)
            throw new IllegalArgumentException("prompt must contain at most " + MAX_PROMPT + " characters");
        int count = tasks == null ? MIN_TASKS : Math.max(MIN_TASKS, Math.min(MAX_TASKS, tasks));
        Set<UUID> only = studentIds == null || studentIds.isEmpty() ? null : Set.copyOf(studentIds);
        return enqueue(actor, lesson, true, cleanPrompt, count, only);
    }

    public Map<String, Object> status(AuthenticatedUser actor, String eventId) {
        requireTeacher(actor);
        GroupLessonResponse lesson = findLesson(actor, eventId)
                .orElseThrow(() -> new IllegalArgumentException("Lesson not found"));
        return summarize(actor, lesson);
    }

    private Map<String, Object> enqueue(AuthenticatedUser teacher, GroupLessonResponse lesson, boolean manualRetry) {
        return enqueue(teacher, lesson, manualRetry, null, null, null);
    }

    private Map<String, Object> enqueue(AuthenticatedUser teacher, GroupLessonResponse lesson, boolean manualRetry,
            String prompt, Integer tasks, Set<UUID> only) {
        List<User> roster = participants.students(teacher.id(), lesson.eventId());
        Set<UUID> protectedStudents = protectedStudents(teacher, lesson.eventId());
        Set<UUID> autoDisabled = settings.autoDisabled(roster.stream().map(User::getId).toList());
        LocalDate date = lesson.startsAt().atZone(BERLIN).toLocalDate();
        for (User student : roster) {
            UUID studentId = student.getId();
            if (only != null && !only.contains(studentId)) continue;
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
            // Started by hand: run again whatever the last job did, unless it is running right now.
            // A pupil who already has a workbook attached was left out above.
            if (manualRetry) db.update("""
                UPDATE morning_personal_workbook_jobs SET state='QUEUED',attempts=0,claim_id=NULL,error_code=NULL,manual=TRUE,
                  draft_id=NULL,updated_at=now()
                WHERE teacher_id=? AND event_id=? AND student_id=? AND state IN ('FAILED','SKIPPED','SUCCEEDED')
                """, teacher.id(), lesson.eventId(), studentId);
            if (manualRetry) db.update("""
                UPDATE morning_personal_workbook_jobs SET teacher_prompt=?,task_count=?,updated_at=now()
                WHERE teacher_id=? AND event_id=? AND student_id=? AND state='QUEUED'
                """, prompt, tasks, teacher.id(), lesson.eventId(), studentId);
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
            SET state='RUNNING',claim_id=?,attempts=attempts+1,updated_at=now(),
                started_at=now(),phase='CONTEXT',phase_at=now(),tasks_written=NULL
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
            Boolean manual = db.queryForObject("""
                SELECT manual FROM morning_personal_workbook_jobs
                WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=?
                """, Boolean.class, job.teacher(), job.event(), job.student(), claim);
            boolean byHand = Boolean.TRUE.equals(manual);
            if (lesson == null || !(byHand ? manualEligible(actor, lesson) : eligible(actor, lesson)) || !participants.includes(actor.id(), job.event(), job.student())
                    || protectedStudents(actor, job.event()).contains(job.student())) {
                finish(job, claim, "SKIPPED", null);
                return;
            }

            if (!byHand && settings.autoDisabled(List.of(job.student())).contains(job.student())) {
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
                Map<String, Object> context = evidence.personalWorkbookGenerationContext(actor, job.event(), job.student());
                Map<String, Object> request = db.queryForMap("""
                    SELECT teacher_prompt,task_count FROM morning_personal_workbook_jobs
                    WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=?
                    """, job.teacher(), job.event(), job.student(), claim);
                String teacherPrompt = request.get("teacher_prompt") == null ? null : String.valueOf(request.get("teacher_prompt"));
                int taskCount = request.get("task_count") instanceof Number n ? n.intValue() : MIN_TASKS;
                // No plan, no previous lesson, no homework: nothing to build on, so no AI call and no retries.
                // A teacher's own prompt is enough to build on.
                if (teacherPrompt == null && !AiLessonPilotService.hasPupilLearningContext(context)) {
                    LOG.info("Morning personal workbook skipped without pupil context teacher={} event={} student={}",
                            job.teacher(), job.event(), job.student());
                    finish(job, claim, "SKIPPED", NO_PUPIL_CONTEXT);
                    if (allSettled(actor, lesson)) notifyTeacher(teacher, job.event(), "Тетради готовы",
                            SETTLED_MESSAGE);
                    return;
                }
                String instruction = workbookInstruction(teacherPrompt, taskCount);
                phase(job, claim, "WRITING");
                WorkbookContentService.Content generated = generateWithTasks(job, claim, context, instruction, taskCount);
                Map<String, Object> result;
                try {
                    phase(job, claim, "RENDERING");
                    result = renderer.create(actor, job.event(), generated.lessonJson(), generated.lessonPlan(), generated.difficulties());
                } catch (IllegalArgumentException firstFailure) {
                    if (!isRepairableLayoutFailure(firstFailure)) throw firstFailure;
                    phase(job, claim, "REPAIRING");
                    generated = generateWithTasks(job, claim, context, instruction + """
                        The previous workbook failed A4 layout QA. Generate a new complete document with at most
                        two independent exercises and four short calculation rows per pupil page, maximum 60 characters
                        per TeX expression, no side-by-side math, and at most three short solution items per teacher page.
                        Keep the same plan, topics, duration, separate answers and mandatory math QA.
                        Keep the same total number of numbered tasks. Never leave a pupil page with only an explanation or hint.
                        """, taskCount);
                    phase(job, claim, "RENDERING");
                    result = renderer.create(actor, job.event(), generated.lessonJson(), generated.lessonPlan(), generated.difficulties());
                }
                draftId = UUID.fromString(String.valueOf(result.get("draftId")));
                if (db.update("""
                    UPDATE morning_personal_workbook_jobs SET draft_id=?,updated_at=now()
                    WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
                    """, draftId, job.teacher(), job.event(), job.student(), claim) != 1) return;
            }
            phase(job, claim, "PUBLISHING");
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

    static String workbookInstruction(String teacherPrompt, int taskCount) {
        String base = """
            Create ONE personal mathematics workbook in German for exactly the pupil specified in context.
            Use this pupil's current individual monthly plan first, group monthly plan as compatible context,
            and this pupil's verified previous lesson and submitted homework. If no monthly plan exists,
            prepare appropriate learning and revision tasks using available evidence. Never include other pupils'
            names, answers, scores or private information. Match calendarDurationMinutes.
            Include a separate teacher-only answer PDF. Do not generate any common/group workbook.
            The pupil workbook must contain AT LEAST %d numbered tasks (exercise or visualTask blocks), numbered
            1, 2, 3 and so on across the whole workbook. Short calculation rows inside one exercise count as one task.
            Use as many A4 pages as needed, usually 2 or 3 tasks per page. Keep writing space compact so two tasks
            fit on every A4 page: exercise.writeLines 3 for a short calculation, at most 5 for a word problem, never more.
            Write every fraction as \\frac{a}{b} (never a/b) and multiplication as \\cdot (never *).
            EVERY pupil page must contain at least one numbered task with space to write the answer. Never make a page
            with only explanations, examples, facts, callouts or a title. Put a short explanation or worked example
            directly above the first task on the same page instead.
            """.formatted(taskCount);
        if (teacherPrompt == null) return base;
        return base + "\nTeacher's instruction for this lesson (follow it, it refines the plan above; the minimum number "
                + "of tasks and the rule that every page has a task still apply):\n" + teacherPrompt + "\n";
    }

    /** One retry when the model returns too few tasks or a pupil page without any task; never fails on that alone. */
    private WorkbookContentService.Content generateWithTasks(JobKey job, UUID claim, Map<String, Object> context,
            String instruction, int taskCount) throws Exception {
        WorkbookContentService.Content generated = content.generate(context, instruction);
        WorkbookTaskCheck.Result check = WorkbookTaskCheck.check(generated.lessonJson());
        tasksWritten(job, claim, check.tasks());
        if (check.tasks() >= taskCount && check.emptyPages() == 0) return generated;
        phase(job, claim, "REWRITING");
        LOG.info("Workbook task check retry tasks={} wanted={} emptyPages={}", check.tasks(), taskCount, check.emptyPages());
        WorkbookContentService.Content retry = content.generate(context, instruction + """
            The previous draft had %d numbered tasks and %d pupil pages without any task. Return a new complete
            document with at least %d numbered tasks and at least one numbered task on EVERY pupil page.
            """.formatted(check.tasks(), check.emptyPages(), taskCount));
        WorkbookTaskCheck.Result second = WorkbookTaskCheck.check(retry.lessonJson());
        tasksWritten(job, claim, Math.max(check.tasks(), second.tasks()));
        WorkbookContentService.Content best = second.emptyPages() < check.emptyPages()
                || (second.emptyPages() == check.emptyPages() && second.tasks() >= check.tasks()) ? retry : generated;
        // Still short: ask only for the missing tasks and append them, at most twice.
        for (int round = 0; round < 2; round++) {
            int have = WorkbookTaskCheck.check(best.lessonJson()).tasks();
            if (have >= taskCount) break;
            int missing = taskCount - have;
            LOG.info("Workbook top-up tasks={} wanted={} round={}", have, taskCount, round + 1);
            try {
                WorkbookContentService.Content extra = content.generate(context, instruction + """
                    ADDITIONAL PAGES ONLY. The workbook already has %d numbered tasks: %s
                    Return a complete lessonJson that contains ONLY %d NEW numbered tasks, numbered %d to %d, on new
                    pupil pages (2 or 3 tasks per page), different from the tasks above and in the same topic and level.
                    teacherPages hold only the solutions of these new tasks; qa.algebra checks only these new tasks.
                    """.formatted(have, WorkbookTaskCheck.titles(best.lessonJson()), missing, have + 1, taskCount));
                String merged = WorkbookTaskCheck.append(best.lessonJson(), extra.lessonJson());
                if (WorkbookTaskCheck.check(merged).tasks() <= have) break;
                best = new WorkbookContentService.Content(merged, best.lessonPlan(), best.difficulties());
                tasksWritten(job, claim, WorkbookTaskCheck.check(merged).tasks());
            } catch (RuntimeException ex) {
                LOG.warn("Workbook top-up failed tasks={} wanted={}: {}", have, taskCount, ex.getMessage());
                break;
            }
        }
        // Last resort: a pupil page with nothing to solve is dropped rather than printed.
        String cleaned = WorkbookTaskCheck.dropEmptyPages(best.lessonJson());
        return cleaned.equals(best.lessonJson()) ? best
                : new WorkbookContentService.Content(cleaned, best.lessonPlan(), best.difficulties());
    }

    /** Progress for the pupil's row on the lesson page; only the current claim writes it. */
    private void phase(JobKey job, UUID claim, String phase) {
        db.update("""
            UPDATE morning_personal_workbook_jobs SET phase=?,phase_at=now()
            WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
            """, phase, job.teacher(), job.event(), job.student(), claim);
    }

    private void tasksWritten(JobKey job, UUID claim, int tasks) {
        db.update("""
            UPDATE morning_personal_workbook_jobs SET tasks_written=?
            WHERE teacher_id=? AND event_id=? AND student_id=? AND claim_id=? AND state='RUNNING'
            """, tasks, job.teacher(), job.event(), job.student(), claim);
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
            SELECT student_id,state,error_code,phase,phase_at,started_at,tasks_written,task_count,updated_at
            FROM morning_personal_workbook_jobs WHERE teacher_id=? AND event_id=?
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
        result.put("students", pupilProgress(roster, withWorkbook, jobs));
        return result;
    }

    /** One row per pupil: READY with a file, otherwise the job's state and live phase. */
    private static List<Map<String, Object>> pupilProgress(List<UUID> roster, Set<UUID> withWorkbook,
            Map<UUID, Map<String, Object>> jobs) {
        List<Map<String, Object>> rows = new ArrayList<>();
        for (UUID pupil : roster) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", pupil.toString());
            var job = jobs.get(pupil);
            if (withWorkbook.contains(pupil)) row.put("state", "READY");
            else if (job == null) row.put("state", "NONE");
            else {
                String state = String.valueOf(job.get("state"));
                row.put("state", state);
                if ("RUNNING".equals(state) && job.get("phase") != null) row.put("phase", String.valueOf(job.get("phase")));
                if (job.get("error_code") != null) row.put("errorCode", String.valueOf(job.get("error_code")));
                if (job.get("tasks_written") instanceof Number n) row.put("tasksWritten", n.intValue());
                if (job.get("task_count") instanceof Number n) row.put("tasksWanted", n.intValue());
                else row.put("tasksWanted", MIN_TASKS);
                Object started = "RUNNING".equals(state) ? job.get("started_at") : job.get("updated_at");
                if (started instanceof java.sql.Timestamp t) row.put("since", t.toInstant().toString());
                else if (started instanceof java.time.OffsetDateTime t) row.put("since", t.toInstant().toString());
            }
            rows.add(row);
        }
        return rows;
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

    /** By hand the teacher may prepare any lesson that has not started yet, not only today's. */
    static boolean manualEligibleAt(UUID teacherId, Instant lessonStart, Instant now, boolean hasTarget) {
        // Independent of the morning run: any day, any hour, before or after the lesson.
        return teacherId != null && lessonStart != null && hasTarget;
    }

    private boolean manualEligible(AuthenticatedUser actor, GroupLessonResponse lesson) {
        return enabled && manualEligibleAt(actor.id(), lesson.startsAt(), Instant.now(),
                lesson.participantStudentIds() != null && !lesson.participantStudentIds().isEmpty());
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
