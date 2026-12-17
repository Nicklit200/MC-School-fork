package com.mcschool.flashcard.lessons;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.common.ResourceNotFoundException;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.liveclasses.OnlineClassRepository;
import com.mcschool.flashcard.liveclasses.OnlineClassService;
import com.mcschool.flashcard.liveclasses.OnlineClassStatus;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

/**
 * One-occurrence substitution with scoped preparation and canonical storage.
 * Never changes the permanent student or lesson owner.
 */
@Service
public class SubstitutionPreparationAccess {
    private final JdbcTemplate jdbc;
    private final LessonHistoryRepository history;
    private final UserRepository users;
    private final LessonParticipantsService participants;
    private final OnlineClassService classes;
    private final OnlineClassRepository rooms;

    public SubstitutionPreparationAccess(JdbcTemplate jdbc, LessonHistoryRepository history,
                                         UserRepository users, LessonParticipantsService participants,
                                         OnlineClassService classes, OnlineClassRepository rooms) {
        this.jdbc = jdbc;
        this.history = history;
        this.users = users;
        this.participants = participants;
        this.classes = classes;
        this.rooms = rooms;
    }

    public record Pupil(UUID studentId, String name) {}
    public record Assignment(UUID id, UUID sourceTeacherId, String eventId, UUID classId, String classStatus, UUID substituteTeacherId,
                             String substituteName, String title, Instant startsAt, Instant endsAt,
                             Instant expiresAt, List<Pupil> pupils) {}

    private static final String ACTIVE = """
            FROM lesson_substitution_preparation d
            JOIN lesson_history h ON h.teacher_id=d.source_teacher_id AND h.event_id=d.event_id
            JOIN users t ON t.id=d.substitute_teacher_id
            JOIN online_classes c ON c.id=d.class_id AND c.instructor_id=d.substitute_teacher_id
            WHERE d.revoked_at IS NULL AND h.deleted_at IS NULL
              AND t.role='TEACHER' AND t.status='ACTIVE' AND t.archived=false
              AND CURRENT_TIMESTAMP < d.expires_at
              AND CURRENT_TIMESTAMP < h.ends_at + interval '24 hours'
            """;
    private static final String SELECT = """
            SELECT d.id,d.source_teacher_id,d.event_id,d.class_id,c.status AS class_status,d.substitute_teacher_id,
                   t.full_name,h.title,h.starts_at,h.ends_at,LEAST(d.expires_at,h.ends_at+interval '24 hours') AS expires_at
            """;

    @Transactional(readOnly = true)
    public List<Assignment> list(AuthenticatedUser teacher) {
        requireActive(teacher, Role.TEACHER);
        return readAssignments(" AND d.substitute_teacher_id=? ORDER BY h.starts_at", teacher.id());
    }

    @Transactional(readOnly = true)
    public List<Assignment> outgoing(AuthenticatedUser teacher) {
        requireActive(teacher, Role.TEACHER);
        return readAssignments(" AND d.source_teacher_id=? ORDER BY h.starts_at", teacher.id());
    }

    @Transactional(readOnly = true)
    public Optional<Assignment> get(AuthenticatedUser admin, UUID owner, String event) {
        requireActive(admin, Role.ADMIN);
        return readAssignments(" AND d.source_teacher_id=? AND d.event_id=?", owner, event)
                .stream().findFirst();
    }

    @Transactional
    public Assignment grant(AuthenticatedUser admin, UUID owner, String event, UUID substitute) {
        requireActive(admin, Role.ADMIN);
        if (owner.equals(substitute) || !users.existsByIdAndRoleAndStatusAndArchivedFalse(
                substitute, Role.TEACHER, UserStatus.ACTIVE)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Choose a different active teacher");
        }
        var substituteUser = users.findForGroupMembershipUpdate(substitute)
                .filter(user -> user.getRole() == Role.TEACHER && !user.isArchived() && user.getStatus() == UserStatus.ACTIVE)
                .orElseThrow(() -> new ResourceNotFoundException("Substitute teacher not found"));
        var ownerUser = users.findById(owner).filter(user -> user.getRole() == Role.TEACHER && !user.isArchived())
                .orElseThrow(() -> new ResourceNotFoundException("Source teacher not found"));
        var lesson = history.findLockedByTeacherIdAndEventId(owner, event)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson not found"));
        if (!Instant.now().isBefore(lesson.getStartsAt())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "A substitute must be assigned before the lesson starts");
        }
        var pupils = participants.students(owner, event);
        if (pupils.isEmpty()) throw new ResponseStatusException(HttpStatus.CONFLICT, "Lesson has no registered active pupils");
        // Both normal saved timetable and existing substitutions are checked.
        // Locking the target teacher serializes simultaneous substitution assignments.
        if (history.findByTeacherIdAndEventId(substitute, event).isPresent()
                || conflicts(substitute, owner, event, lesson.getStartsAt(), lesson.getEndsAt())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Substitute teacher has an overlapping lesson");
        }
        var room = classes.prepareSubstitutionRoom(
                new AuthenticatedUser(owner, ownerUser.getEmail(), Role.TEACHER), lesson.toResponse());
        if (room.getStatus() != OnlineClassStatus.SCHEDULED) throw new ResponseStatusException(
                HttpStatus.CONFLICT, "Cannot change the instructor after the classroom opens");
        room.assignInstructor(substituteUser);
        rooms.saveAndFlush(room);
        revokeExisting(admin, owner, event);
        UUID id = UUID.randomUUID();
        jdbc.update("""
                INSERT INTO lesson_substitution_preparation
                    (id,source_teacher_id,event_id,substitute_teacher_id,class_id,created_by,created_at,expires_at)
                VALUES (?,?,?,?,?,?,CURRENT_TIMESTAMP,?)
                """, id, owner, event, substitute, room.getId(), admin.id(), java.sql.Timestamp.from(lesson.getEndsAt().plusSeconds(86_400)));
        for (var pupil : pupils) {
            jdbc.update("INSERT INTO lesson_substitution_preparation_pupils(grant_id,student_id) VALUES (?,?)",
                    id, pupil.getId());
        }
        return readAssignments(" AND d.id=?", id).stream().findFirst().orElseThrow();
    }

    @Transactional
    public void revoke(AuthenticatedUser admin, UUID owner, String event) {
        requireActive(admin, Role.ADMIN);
        history.findLockedByTeacherIdAndEventId(owner, event)
                .orElseThrow(() -> new ResourceNotFoundException("Lesson not found"));
        var active = jdbc.queryForList("SELECT class_id FROM lesson_substitution_preparation WHERE source_teacher_id=? AND event_id=? AND revoked_at IS NULL", UUID.class, owner, event).stream().findFirst();
        if (active.isEmpty()) return;
        var room = rooms.findForUpdate(active.get())
                .orElseThrow(() -> new ResourceNotFoundException("Classroom not found"));
        if (room.getStatus() != OnlineClassStatus.SCHEDULED)
            throw new ResponseStatusException(HttpStatus.CONFLICT, "Cannot revoke substitution after the classroom opens");
        room.assignInstructor(null);
        rooms.saveAndFlush(room);
        revokeExisting(admin, owner, event);
    }

    private boolean conflicts(UUID substitute, UUID owner, String event, Instant start, Instant end) {
        var from=java.sql.Timestamp.from(start); var to=java.sql.Timestamp.from(end);
        Integer regular = jdbc.queryForObject("""
                SELECT count(*) FROM lesson_history
                WHERE teacher_id=? AND deleted_at IS NULL AND starts_at<? AND ends_at>?
                """, Integer.class, substitute, to, from);
        Integer delegated = jdbc.queryForObject("""
                SELECT count(*) FROM lesson_substitution_preparation d
                JOIN lesson_history h ON h.teacher_id=d.source_teacher_id AND h.event_id=d.event_id
                WHERE d.revoked_at IS NULL AND h.deleted_at IS NULL AND d.expires_at>CURRENT_TIMESTAMP
                  AND d.substitute_teacher_id=? AND NOT (d.source_teacher_id=? AND d.event_id=?)
                  AND (h.event_id=? OR (h.starts_at<? AND h.ends_at>?))
                """, Integer.class, substitute, owner, event, event, to, from);
        return regular != null && regular > 0 || delegated != null && delegated > 0;
    }

    /** Exact active delegated occurrence, with owned events taking precedence. */
    @Transactional(readOnly = true)
    public Optional<Assignment> assignmentFor(AuthenticatedUser actor, String eventId) {
        if (actor == null || actor.role()!=Role.TEACHER) return Optional.empty();
        if (history.findByTeacherIdAndEventId(actor.id(),eventId).isPresent()) return Optional.empty();
        var grants = readAssignments(" AND d.substitute_teacher_id=? AND d.event_id=?", actor.id(), eventId);
        if (grants.size()>1) throw new ResourceNotFoundException("Lesson not found");
        return grants.stream().findFirst();
    }

    /** Resolve canonical storage ONLY for this exact active substitution event. Never use as a security principal. */
    @Transactional(readOnly = true)
    public AuthenticatedUser storageTeacher(AuthenticatedUser actor, String eventId) {
        return storageTeacher(actor,eventId,null);
    }

    /** Personal materials additionally require the pupil to be in the grant's current roster. */
    @Transactional(readOnly = true)
    public AuthenticatedUser storageTeacher(AuthenticatedUser actor, String eventId, UUID studentId) {
        var assignment = assignmentFor(actor,eventId);
        if (assignment.isEmpty() && actor!=null && actor.role()==Role.TEACHER
                && history.findByTeacherIdAndEventId(actor.id(),eventId).isEmpty()) {
            Integer former=jdbc.queryForObject("SELECT count(*) FROM lesson_substitution_preparation WHERE substitute_teacher_id=? AND event_id=?", Integer.class,actor.id(),eventId);
            if(former!=null && former>0) throw new ResourceNotFoundException("Lesson not found");
        }
        return assignment.map(grant -> {
            if (grant.pupils().isEmpty() || studentId!=null && grant.pupils().stream().noneMatch(p->p.studentId().equals(studentId)))
                throw new ResourceNotFoundException("Lesson not found");
            var owner=users.findById(grant.sourceTeacherId())
                    .filter(u->u.getRole()==Role.TEACHER && !u.isArchived())
                    .orElseThrow(()->new ResourceNotFoundException("Lesson not found"));
            return new AuthenticatedUser(owner.getId(),owner.getEmail(),Role.TEACHER);
        }).orElse(actor);
    }

    /** True for an active scheduled/open source occurrence: schedule/roster mutations must wait. */
    @Transactional(readOnly = true)
    public boolean isAssigned(UUID owner, String eventId) {
        Integer count=jdbc.queryForObject("""
                SELECT count(*) FROM lesson_substitution_preparation d
                JOIN online_classes c ON c.id=d.class_id
                WHERE d.source_teacher_id=? AND d.event_id=? AND d.revoked_at IS NULL
                  AND c.status IN ('SCHEDULED','LOBBY_OPEN','LIVE')
                """,Integer.class,owner,eventId);
        return count!=null&&count>0;
    }

    private void revokeExisting(AuthenticatedUser admin, UUID owner, String event) {
        jdbc.update("""
                UPDATE lesson_substitution_preparation SET revoked_at=CURRENT_TIMESTAMP,revoked_by=?
                WHERE source_teacher_id=? AND event_id=? AND revoked_at IS NULL
                """, admin.id(), owner, event);
    }

    /**
     * A current grant permits previous lessons of this pupil only.
     * Both the original scope and the occurrence's current roster must contain the pupil.
     * Returning a latest cutoff handles overlapping grants without widening to future lessons.
     */
    @Transactional(readOnly = true)
    public Optional<Instant> historyCutoff(AuthenticatedUser caller, UUID studentId) {
        if (caller == null || caller.role() != Role.TEACHER) return Optional.empty();
        return readAssignments(" AND d.substitute_teacher_id=?", caller.id()).stream()
                .filter(assignment -> assignment.pupils().stream().anyMatch(p -> p.studentId().equals(studentId)))
                .map(Assignment::startsAt)
                .max(Instant::compareTo)
                .map(start -> start.isBefore(Instant.now()) ? start : Instant.now());
    }

    private List<Assignment> readAssignments(String filter, Object... args) {
        var rows = jdbc.query(SELECT + ACTIVE + filter, (rs, i) -> new Assignment(
                rs.getObject("id", UUID.class), rs.getObject("source_teacher_id", UUID.class),
                rs.getString("event_id"), rs.getObject("class_id", UUID.class), rs.getString("class_status"), rs.getObject("substitute_teacher_id", UUID.class),
                rs.getString("full_name"), rs.getString("title"), rs.getTimestamp("starts_at").toInstant(),
                rs.getTimestamp("ends_at").toInstant(), rs.getTimestamp("expires_at").toInstant(), List.of()), args);
        return rows.stream().map(row -> new Assignment(row.id(), row.sourceTeacherId(), row.eventId(), row.classId(), row.classStatus(),
                row.substituteTeacherId(), row.substituteName(), row.title(), row.startsAt(), row.endsAt(),
                row.expiresAt(), currentPupils(row))).toList();
    }

    private List<Pupil> currentPupils(Assignment row) {
        var snapshot = jdbc.queryForList(
                "SELECT student_id FROM lesson_substitution_preparation_pupils WHERE grant_id=?", UUID.class, row.id());
        return participants.students(row.sourceTeacherId(), row.eventId()).stream()
                .filter(user -> snapshot.contains(user.getId()))
                .map(user -> new Pupil(user.getId(), user.getFullName())).toList();
    }

    private void requireActive(AuthenticatedUser caller, Role role) {
        if (caller == null || caller.role() != role ||
                !users.existsByIdAndRoleAndStatusAndArchivedFalse(caller.id(), role, UserStatus.ACTIVE)) {
            throw new ResourceNotFoundException("Account not found");
        }
    }
}
