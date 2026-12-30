package com.mcschool.flashcard.homeworks;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.users.Role;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import tools.jackson.databind.ObjectMapper;

/** Checked homework for the pupil, disputes by the pupil or a parent, and the open disputes for the teacher. */
@RestController
@RequestMapping("/api/v1")
public class HomeworkDisputeController {
    public record DisputeRequest(@NotNull @Min(0) Integer task, @Size(max = 500) String comment) {}
    /** One disputed task as the pupil's teacher sees it. */
    public record Dispute(UUID homeworkId, UUID studentId, String studentName, LocalDate startDate, String number, String task,
                          String studentAnswer, String correctAnswer, String note, String raisedBy, String comment, Instant createdAt) {}

    private final HomeworkAutoCheckService checks;
    private final JdbcTemplate db;
    private final ObjectMapper mapper;

    public HomeworkDisputeController(HomeworkAutoCheckService checks, JdbcTemplate db, ObjectMapper mapper) {
        this.checks = checks;
        this.db = db;
        this.mapper = mapper;
    }

    @GetMapping("/study/homework-results")
    @PreAuthorize("hasRole('STUDENT')")
    public Map<UUID, HomeworkCheckResult> results(@AuthenticationPrincipal AuthenticatedUser caller) {
        return checks.resultsFor(caller.id());
    }

    /** The pupil, or a parent of the pupil, disagrees with a task that was marked wrong. Repeating it changes nothing. */
    @PostMapping("/homeworks/{homeworkId}/disputes")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    @PreAuthorize("hasAnyRole('STUDENT', 'PARENT')")
    public void dispute(@AuthenticationPrincipal AuthenticatedUser caller, @PathVariable UUID homeworkId,
                        @Valid @RequestBody DisputeRequest request) {
        List<UUID> pupil = db.queryForList(
                "SELECT u.id FROM homeworks h JOIN users u ON u.id = h.student_id WHERE h.id = ? AND NOT u.archived AND "
                        + (caller.role() == Role.PARENT ? "u.parent_id = ?" : "u.id = ?"), UUID.class, homeworkId, caller.id());
        HomeworkCheckResult result = pupil.isEmpty() ? null : checks.resultsFor(pupil.get(0)).get(homeworkId);
        if (result == null || result.mistakes().stream().noneMatch(mistake -> mistake.index() == request.task()))
            throw new ResourceNotFoundException("Checked task not found");
        String comment = request.comment() == null || request.comment().isBlank() ? null : request.comment().strip();
        db.update("""
                INSERT INTO homework_check_disputes(homework_id, task_index, raised_by, user_id, comment) VALUES (?, ?, ?, ?, ?)
                ON CONFLICT (homework_id, task_index) DO NOTHING
                """, homeworkId, request.task(), caller.role().name(), caller.id(), comment);
    }

    /** Open disputes of the teacher's own pupils; a new check or a result written by hand settles them. No teacher page shows them yet. */
    @GetMapping("/homework-disputes")
    @PreAuthorize("hasRole('TEACHER')")
    public List<Dispute> open(@AuthenticationPrincipal AuthenticatedUser caller) {
        return db.query("""
                SELECT d.homework_id, u.id AS student_id, u.full_name, h.start_date, (c.tasks -> d.task_index)::text AS task,
                       d.raised_by, d.comment, d.created_at
                FROM homework_check_disputes d JOIN homework_checks c ON c.homework_id = d.homework_id
                JOIN homeworks h ON h.id = d.homework_id JOIN users u ON u.id = h.student_id
                WHERE u.teacher_id = ? AND NOT u.archived AND c.state = 'READY'
                ORDER BY h.start_date DESC, d.task_index LIMIT 100
                """, (rs, i) -> {
            String json = rs.getString("task");
            Map<?, ?> task = json == null ? Map.of() : mapper.readValue(json, Map.class);
            return new Dispute(rs.getObject("homework_id", UUID.class), rs.getObject("student_id", UUID.class), rs.getString("full_name"),
                    rs.getObject("start_date", LocalDate.class), HomeworkCheckResult.text(task, "number"), HomeworkCheckResult.text(task, "task"),
                    HomeworkCheckResult.text(task, "studentAnswer"), HomeworkCheckResult.text(task, "correctAnswer"),
                    HomeworkCheckResult.text(task, "note"), rs.getString("raised_by"), rs.getString("comment"),
                    rs.getTimestamp("created_at").toInstant());
        }, caller.id());
    }
}
