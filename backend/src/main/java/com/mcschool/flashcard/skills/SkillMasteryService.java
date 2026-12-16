package com.mcschool.flashcard.skills;

import com.mcschool.flashcard.auth.AuthenticatedUser;
import com.mcschool.flashcard.groups.StudentGroup;
import com.mcschool.flashcard.groups.StudentGroupMemberRepository;
import com.mcschool.flashcard.groups.StudentGroupRepository;
import com.mcschool.flashcard.users.Role;
import com.mcschool.flashcard.users.User;
import com.mcschool.flashcard.users.UserRepository;
import com.mcschool.flashcard.users.UserStatus;
import java.time.Instant;
import java.util.*;
import org.springframework.http.HttpStatus;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

@Service
public class SkillMasteryService {
    public record StudentOption(UUID id, String fullName, Integer grade, String schoolType) {}
    public record GroupOption(UUID id, String name, List<StudentOption> students) {}
    public record MasterySnapshot(UUID studentId, String studentName, Map<String,Integer> mastery, Instant updatedAt) {}
    public record MasteryHistoryEntry(long id, UUID studentId, String studentName, String skillId,
                                      int previousMastery, int mastery, Instant updatedAt, UUID updatedBy,
                                      Instant lessonAt, String lessonTitle, UUID lessonId) {}
    public record UpdateRequest(int mastery) {}

    private final JdbcTemplate jdbc;
    private final UserRepository users;
    private final SkillBoardService boards;
    private final StudentGroupRepository groups;
    private final StudentGroupMemberRepository groupMembers;

    public SkillMasteryService(JdbcTemplate jdbc, UserRepository users, SkillBoardService boards,
                               StudentGroupRepository groups, StudentGroupMemberRepository groupMembers) {
        this.jdbc = jdbc;
        this.users = users;
        this.boards = boards;
        this.groups = groups;
        this.groupMembers = groupMembers;
    }

    @Transactional(readOnly = true)
    public List<StudentOption> listStudents(AuthenticatedUser caller) {
        requireReader(caller);
        List<User> visible;
        if (caller.role() == Role.ADMIN) {
            visible = users.findAllByRoleAndStatusAndArchivedFalseOrderByFullNameAsc(Role.STUDENT, UserStatus.ACTIVE);
        } else {
            visible = users.findAllByTeacherIdAndRoleAndArchivedFalseOrderByFullNameAsc(caller.id(), Role.STUDENT)
                    .stream().filter(u -> u.getStatus() == UserStatus.ACTIVE).toList();
        }
        return visible.stream().map(u -> new StudentOption(u.getId(), u.getFullName(), u.getGrade(), u.getSchoolType())).toList();
    }

    @Transactional(readOnly = true)
    public List<GroupOption> listGroups(AuthenticatedUser caller) {
        requireReader(caller);
        List<StudentGroup> visible = caller.role() == Role.ADMIN
                ? groups.findAll()
                : groups.findAllByTeacherIdOrderByNameAsc(caller.id());
        return visible.stream()
                .sorted(Comparator.comparing(StudentGroup::getName, String.CASE_INSENSITIVE_ORDER))
                .map(group -> new GroupOption(
                        group.getId(),
                        group.getName(),
                        groupMembers.findAllByGroupIdOrderByStudentFullNameAsc(group.getId()).stream()
                                .map(member -> member.getStudent())
                                .filter(student -> !student.isArchived() && student.getStatus() == UserStatus.ACTIVE)
                                .map(student -> new StudentOption(
                                        student.getId(),
                                        student.getFullName(),
                                        student.getGrade(),
                                        student.getSchoolType()))
                                .toList()))
                .toList();
    }

    @Transactional(readOnly = true)
    public MasterySnapshot get(String boardId, UUID studentId, AuthenticatedUser caller) {
        User student = requireVisibleStudent(caller, studentId);
        boards.get(boardId);
        LinkedHashMap<String,Integer> values = new LinkedHashMap<>();
        jdbc.query("""
            SELECT skill_id, mastery
            FROM student_skill_mastery
            WHERE student_id = ? AND board_id = ?
            ORDER BY skill_id
            """, (rs, rowNum) -> Map.entry(rs.getString(1), rs.getInt(2)), studentId, boardId)
            .forEach(entry -> values.put(entry.getKey(), entry.getValue()));
        Instant updatedAt = jdbc.query("""
            SELECT max(updated_at) FROM student_skill_mastery
            WHERE student_id = ? AND board_id = ?
            """, rs -> rs.next() && rs.getTimestamp(1) != null ? rs.getTimestamp(1).toInstant() : null, studentId, boardId);
        return new MasterySnapshot(studentId, student.getFullName(), values, updatedAt);
    }

    @Transactional(readOnly = true)
    public List<MasteryHistoryEntry> history(String boardId, UUID studentId, AuthenticatedUser caller) {
        User student = requireVisibleStudent(caller, studentId);
        boards.get(boardId);
        return jdbc.query("""
            SELECT h.id,h.skill_id,h.previous_mastery,h.mastery,h.updated_at,h.updated_by,
                   classroom.id AS lesson_id,classroom.title AS lesson_title,
                   classroom.scheduled_start_at AS lesson_at
            FROM student_skill_mastery_history h
            -- Only a real recorded skill-evidence change can be linked to a lesson.
            -- Both timestamps use transaction-time now(), so the exact mastery
            -- and short time window uniquely identify this update. Do not guess
            -- a lesson from the student's timetable for manual updates.
            LEFT JOIN LATERAL (
                SELECT e.source_ref
                FROM student_skill_evidence e
                WHERE e.student_id=h.student_id AND e.board_id=h.board_id
                  AND e.skill_id=h.skill_id AND e.mastery_after=h.mastery
                  AND e.source_type='LESSON'
                  AND e.recorded_at BETWEEN h.updated_at-INTERVAL '10 seconds'
                                        AND h.updated_at+INTERVAL '10 seconds'
                ORDER BY abs(extract(epoch from e.recorded_at-h.updated_at)),e.id DESC
                LIMIT 1
            ) matched ON true
            LEFT JOIN online_classes classroom ON classroom.id =
                CASE WHEN substring(matched.source_ref from 1 for 36) ~*
                    '^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$'
                    THEN substring(matched.source_ref from 1 for 36)::uuid
                    ELSE NULL END
            WHERE h.student_id=? AND h.board_id=?
            ORDER BY h.updated_at DESC,h.id DESC
            LIMIT 500
            """, (rs, rowNum) -> new MasteryHistoryEntry(
                rs.getLong("id"),studentId,student.getFullName(),rs.getString("skill_id"),
                rs.getInt("previous_mastery"),rs.getInt("mastery"),
                rs.getTimestamp("updated_at").toInstant(),
                rs.getObject("updated_by", UUID.class),
                rs.getTimestamp("lesson_at")==null?null:rs.getTimestamp("lesson_at").toInstant(),
                rs.getString("lesson_title"),
                rs.getObject("lesson_id",UUID.class)
            ),studentId,boardId);
    }

    @Transactional
    public MasterySnapshot update(String boardId, UUID studentId, String skillId, int mastery, AuthenticatedUser caller) {
        if (mastery < 0 || mastery > 100) throw bad("Процент должен быть от 0 до 100");
        requireVisibleStudent(caller, studentId);
        SkillBoardService.Snapshot board = boards.get(boardId);
        boolean exists = board.data().nodes().stream()
                .anyMatch(n -> n.id().equals(skillId) && n.kind().equals("skill") && !n.archived());
        if (!exists) throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Навык не найден или находится в архиве");
        Integer previous = jdbc.query("""
            SELECT mastery FROM student_skill_mastery
            WHERE student_id = ? AND board_id = ? AND skill_id = ?
            """, rs -> rs.next() ? rs.getInt(1) : null, studentId, boardId, skillId);
        // An explicitly assessed zero is different from an unassessed skill.
        if (previous != null && previous == mastery) return get(boardId, studentId, caller);
        jdbc.update("""
            INSERT INTO student_skill_mastery(student_id, board_id, skill_id, mastery, updated_at, updated_by)
            VALUES (?, ?, ?, ?, now(), ?)
            ON CONFLICT(student_id, board_id, skill_id)
            DO UPDATE SET mastery = excluded.mastery, updated_at = now(), updated_by = excluded.updated_by
            """, studentId, boardId, skillId, mastery, caller.id());
        jdbc.update("""
            INSERT INTO student_skill_mastery_history(
                student_id, board_id, skill_id, previous_mastery, mastery, updated_at, updated_by
            ) VALUES (?, ?, ?, ?, ?, now(), ?)
            """, studentId, boardId, skillId, previous == null ? 0 : previous, mastery, caller.id());
        return get(boardId, studentId, caller);
    }

    /** The pupil, if this admin or teacher may see them. */
    public User visibleStudent(AuthenticatedUser caller, UUID studentId) {
        return requireVisibleStudent(caller, studentId);
    }

    private User requireVisibleStudent(AuthenticatedUser caller, UUID studentId) {
        requireReader(caller);
        User student = users.findById(studentId)
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Ученик не найден"));
        if (student.getRole() != Role.STUDENT || student.isArchived())
            throw new ResponseStatusException(HttpStatus.NOT_FOUND, "Ученик не найден");
        if (caller.role() == Role.TEACHER) {
            if (student.getTeacher() == null || !caller.id().equals(student.getTeacher().getId()))
                throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Этот ученик относится к другому преподавателю");
        }
        return student;
    }

    private static void requireReader(AuthenticatedUser caller) {
        if (caller == null || caller.id() == null || (caller.role() != Role.ADMIN && caller.role() != Role.TEACHER))
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Нужен вход администратора или преподавателя");
    }

    private static ResponseStatusException bad(String message) {
        return new ResponseStatusException(HttpStatus.BAD_REQUEST, message);
    }
}
