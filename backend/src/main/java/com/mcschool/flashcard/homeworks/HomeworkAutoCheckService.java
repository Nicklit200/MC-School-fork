package com.mcschool.flashcard.homeworks;

import tools.jackson.databind.ObjectMapper;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.lessons.AiLessonPilotService;
import com.mcschool.flashcard.lessons.AiLessonPilotService.HomeworkTaskCheck;
import com.mcschool.flashcard.lessons.TeacherFeatureService;
import jakarta.annotation.PreDestroy;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import java.sql.Timestamp;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Base64;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import javax.imageio.ImageIO;
import org.apache.pdfbox.Loader;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.rendering.ImageType;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.event.TransactionalEventListener;

/**
 * Teachers with the HOMEWORK_AUTO_CHECK feature: when a pupil hands in a
 * homework, the AI reads the handed-in pages, recomputes every task and stores how many are right and which
 * ones are wrong. The teacher and the pupil's parents see the share of right answers per homework and the mistakes.
 * Nothing runs for other teachers.
 */
@Service
public class HomeworkAutoCheckService {
    /** A homework was handed in by its pupil. */
    public record HomeworkHandedIn(UUID homeworkId, UUID teacherId) {}
    /** The stored check of one homework, as the teacher sees it. */
    public record Check(UUID homeworkId, String state, Integer correct, Integer total, Object tasks, Instant checkedAt, String source) {}
    /** One task as the teacher records it by hand. */
    public record ManualTask(@Size(max = 20) String number, @Size(max = 120) String topic,
                             @NotBlank @Pattern(regexp = "correct|wrong|missing|unreadable") String status,
                             @Size(max = 120) String studentAnswer, @Size(max = 120) String correctAnswer, @Size(max = 400) String note) {}
    /** A check written by hand: either the task list, or just how many of how many were right. */
    public record ManualCheck(@Min(0) @Max(500) Integer correct, @Min(0) @Max(500) Integer total, @Size(max = 200) List<@Valid ManualTask> tasks) {}

    static final int MAX_PAGES = 12;
    private static final float DPI = 110f;
    /** A check that has been "running" this long is taken as lost (for example after a restart). */
    private static final int STALE_MINUTES = 15;
    private static final Logger LOG = LoggerFactory.getLogger(HomeworkAutoCheckService.class);

    private final JdbcTemplate db;
    private final AiLessonPilotService ai;
    private final TeacherFeatureService features;
    private final ObjectMapper mapper;
    private final ExecutorService worker = Executors.newSingleThreadExecutor(runnable -> {
        Thread thread = new Thread(runnable, "homework-auto-check");
        thread.setDaemon(true);
        return thread;
    });
    private final Set<UUID> pending = ConcurrentHashMap.newKeySet();

    public HomeworkAutoCheckService(JdbcTemplate db, AiLessonPilotService ai, TeacherFeatureService features, ObjectMapper mapper) {
        this.db = db;
        this.ai = ai;
        this.features = features;
        this.mapper = mapper;
    }

    @PreDestroy
    void stop() { worker.shutdownNow(); }

    public boolean enabledFor(UUID teacherId) {
        return teacherId != null && features.enabled(teacherId, TeacherFeatureService.HOMEWORK_AUTO_CHECK);
    }

    /** Runs after the hand-in committed, so the check reads the stored submission. */
    @TransactionalEventListener(fallbackExecution = true)
    public void onHandedIn(HomeworkHandedIn event) {
        if (event == null || !enabledFor(event.teacherId()) || !ai.isConfigured()) return;
        start(event.homeworkId());
    }

    /** The teacher asks to check (again) a handed-in homework of one of their pupils. */
    public Check requestCheck(UUID teacherId, UUID homeworkId) {
        if (!enabledFor(teacherId)) throw new IllegalArgumentException("Homework check is not enabled for this teacher account");
        if (!ai.isConfigured()) throw new IllegalStateException("AI is not configured");
        var owner = db.queryForList("""
                SELECT h.submitted_at FROM homeworks h JOIN users u ON u.id = h.student_id
                WHERE h.id = ? AND u.teacher_id = ? AND h.submitted_pdf IS NOT NULL AND h.submitted_at IS NOT NULL
                """, homeworkId, teacherId);
        if (owner.isEmpty()) throw new ResourceNotFoundException("Homework not found");
        start(homeworkId);
        return new Check(homeworkId, "RUNNING", null, null, null, Instant.now(), "AI");
    }

    /**
     * The teacher writes the result by hand, as a fallback to the AI check. With a task list the counts come from it
     * (as for the AI); without one the teacher gives how many of how many tasks were right.
     */
    public Check saveManual(UUID teacherId, UUID homeworkId, ManualCheck request) {
        if (!enabledFor(teacherId)) throw new IllegalArgumentException("Homework check is not enabled for this teacher account");
        if (request == null) throw new IllegalArgumentException("Check is required");
        var owner = db.queryForList("""
                SELECT h.submitted_at FROM homeworks h JOIN users u ON u.id = h.student_id WHERE h.id = ? AND u.teacher_id = ?
                """, homeworkId, teacherId);
        if (owner.isEmpty()) throw new ResourceNotFoundException("Homework not found");
        Timestamp submittedAt = (Timestamp) owner.get(0).get("submitted_at");
        List<ManualTask> tasks = request.tasks() == null ? List.of() : request.tasks();
        int correct;
        int total;
        List<HomeworkTaskCheck> stored = null;
        if (!tasks.isEmpty()) {
            stored = tasks.stream().map(t -> new HomeworkTaskCheck(blank(t.number()), blank(t.topic()), t.status(),
                    blank(t.studentAnswer()), blank(t.correctAnswer()), blank(t.note()), "", "")).toList();
            correct = (int) stored.stream().filter(t -> "correct".equals(t.status())).count();
            total = (int) stored.stream().filter(t -> !"unreadable".equals(t.status())).count();
        } else {
            if (request.correct() == null || request.total() == null) throw new IllegalArgumentException("Give tasks, or correct and total");
            if (request.correct() > request.total()) throw new IllegalArgumentException("correct cannot be more than total");
            correct = request.correct();
            total = request.total();
        }
        String json = stored == null ? null : mapper.writeValueAsString(stored);
        db.update("DELETE FROM homework_check_disputes WHERE homework_id = ?", homeworkId);
        db.update("""
                INSERT INTO homework_checks (homework_id, state, correct, total, tasks, submitted_at, checked_at, source)
                VALUES (?, 'READY', ?, ?, CAST(? AS jsonb), ?, now(), 'MANUAL')
                ON CONFLICT (homework_id) DO UPDATE SET state = 'READY', correct = EXCLUDED.correct, total = EXCLUDED.total,
                    tasks = EXCLUDED.tasks, submitted_at = EXCLUDED.submitted_at, checked_at = now(), source = 'MANUAL'
                """, homeworkId, correct, total, json, submittedAt);
        return new Check(homeworkId, "READY", correct, total, stored, Instant.now(), "MANUAL");
    }

    private static String blank(String value) { return value == null ? "" : value.trim(); }

    /** Stored checks of one pupil's homeworks; only for the pupil's own teacher. */
    public List<Check> checksFor(UUID teacherId, UUID studentId) {
        return stored(studentId, teacherId);
    }

    /** Results by homework for the pupil and the parents. The caller has verified that these are their homeworks. */
    public Map<UUID, HomeworkCheckResult> resultsFor(UUID studentId) {
        Map<UUID, Set<Integer>> disputed = new HashMap<>();
        db.query("""
                SELECT d.homework_id, d.task_index FROM homework_check_disputes d JOIN homeworks h ON h.id = d.homework_id
                WHERE h.student_id = ?
                """, rs -> {
            disputed.computeIfAbsent(rs.getObject(1, UUID.class), id -> new HashSet<>()).add(rs.getInt(2));
        }, studentId);
        Map<UUID, HomeworkCheckResult> byHomework = new LinkedHashMap<>();
        for (Check check : stored(studentId, null)) {
            HomeworkCheckResult result = HomeworkCheckResult.of(check, disputed.getOrDefault(check.homeworkId(), Set.of()));
            if (result != null) byHomework.put(check.homeworkId(), result);
        }
        return byHomework;
    }

    private List<Check> stored(UUID studentId, UUID teacherId) {
        return db.query("""
                SELECT c.homework_id, c.state, c.correct, c.total, c.tasks::text AS tasks, c.checked_at, c.source
                FROM homework_checks c JOIN homeworks h ON h.id = c.homework_id JOIN users u ON u.id = h.student_id
                WHERE h.student_id = ? AND (CAST(? AS uuid) IS NULL OR u.teacher_id = ?) AND (c.submitted_at IS NULL OR c.submitted_at = h.submitted_at)
                ORDER BY h.start_date
                """, (rs, i) -> {
            String state = rs.getString("state");
            Timestamp at = rs.getTimestamp("checked_at");
            if ("RUNNING".equals(state) && at != null && at.toInstant().isBefore(Instant.now().minusSeconds(STALE_MINUTES * 60L))) state = "FAILED";
            Object tasks = null;
            String json = rs.getString("tasks");
            if (json != null) {
                try { tasks = mapper.readValue(json, List.class); } catch (Exception ignored) { tasks = List.of(); }
            }
            return new Check(rs.getObject("homework_id", UUID.class), state, (Integer) rs.getObject("correct"),
                    (Integer) rs.getObject("total"), tasks, at == null ? null : at.toInstant(), rs.getString("source"));
        }, studentId, teacherId, teacherId);
    }

    private void start(UUID homeworkId) {
        if (!pending.add(homeworkId)) return;
        worker.submit(() -> {
            try {
                check(homeworkId);
            } catch (RuntimeException ex) {
                LOG.warn("Homework check failed homework={} type={}", homeworkId, ex.getClass().getSimpleName());
            } finally {
                pending.remove(homeworkId);
            }
        });
    }

    void check(UUID homeworkId) {
        var rows = db.queryForList("SELECT submitted_pdf, submitted_at FROM homeworks WHERE id = ? AND submitted_pdf IS NOT NULL", homeworkId);
        if (rows.isEmpty()) return;
        byte[] pdf = (byte[]) rows.get(0).get("submitted_pdf");
        Timestamp submittedAt = (Timestamp) rows.get(0).get("submitted_at");
        db.update("""
                INSERT INTO homework_checks (homework_id, state, submitted_at, checked_at, source) VALUES (?, 'RUNNING', ?, now(), 'AI')
                ON CONFLICT (homework_id) DO UPDATE SET state = 'RUNNING', correct = NULL, total = NULL, tasks = NULL,
                    submitted_at = EXCLUDED.submitted_at, checked_at = now(), source = 'AI'
                """, homeworkId, submittedAt);
        db.update("DELETE FROM homework_check_disputes WHERE homework_id = ?", homeworkId);
        try {
            List<HomeworkTaskCheck> tasks = ai.homeworkCheck(pages(pdf));
            if (tasks.isEmpty()) {
                finish(homeworkId, submittedAt, "FAILED", null, null, null);
                return;
            }
            int correct = (int) tasks.stream().filter(t -> "correct".equals(t.status())).count();
            int total = (int) tasks.stream().filter(t -> !"unreadable".equals(t.status())).count();
            finish(homeworkId, submittedAt, "READY", correct, total, mapper.writeValueAsString(tasks));
        } catch (Exception ex) {
            finish(homeworkId, submittedAt, "FAILED", null, null, null);
            if (ex instanceof RuntimeException runtime) throw runtime;
            throw new IllegalStateException(ex);
        }
    }

    private void finish(UUID homeworkId, Timestamp submittedAt, String state, Integer correct, Integer total, String tasks) {
        // A newer hand-in replaced the one checked here, or the teacher wrote the result by hand meanwhile: keep that row.
        db.update("""
                UPDATE homework_checks SET state = ?, correct = ?, total = ?, tasks = CAST(? AS jsonb), checked_at = now()
                WHERE homework_id = ? AND submitted_at IS NOT DISTINCT FROM ? AND source = 'AI'
                """, state, correct, total, tasks, homeworkId, submittedAt);
    }

    static List<Map<String, Object>> pages(byte[] pdf) throws java.io.IOException {
        List<Map<String, Object>> images = new ArrayList<>();
        try (PDDocument document = Loader.loadPDF(pdf)) {
            PDFRenderer renderer = new PDFRenderer(document);
            int count = Math.min(MAX_PAGES, document.getNumberOfPages());
            for (int index = 0; index < count; index++) {
                BufferedImage image = renderer.renderImageWithDPI(index, DPI, ImageType.RGB);
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                ImageIO.write(image, "jpg", out);
                var page = new LinkedHashMap<String, Object>();
                page.put("pageNumber", index + 1);
                page.put("imageDataUrl", "data:image/jpeg;base64," + Base64.getEncoder().encodeToString(out.toByteArray()));
                images.add(page);
            }
        }
        return images;
    }
}
