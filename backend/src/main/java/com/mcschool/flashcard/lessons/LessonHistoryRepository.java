package com.mcschool.flashcard.lessons;

import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

public interface LessonHistoryRepository extends JpaRepository<LessonHistoryEntry, LessonHistoryEntry.Key> {
    Optional<LessonHistoryEntry> findByTeacherIdAndEventId(UUID teacherId, String eventId);
    /**
     * Calendar refresh: locks the row whether or not the lesson was deleted on the site.
     * A deleted lesson still in Google must be found here, otherwise the refresh would
     * try to insert a second row with the same key and fail for the whole schedule.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from LessonHistoryEntry l where l.teacher.id = :teacherId and l.eventId = :eventId")
    Optional<LessonHistoryEntry> findLockedIncludingDeleted(@Param("teacherId") UUID teacherId, @Param("eventId") String eventId);
    /** Serializes replacement of phone pairings for the same lesson. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select l from LessonHistoryEntry l where l.teacher.id = :teacherId and l.eventId = :eventId and l.deletedAt is null")
    Optional<LessonHistoryEntry> findLockedByTeacherIdAndEventId(
            @Param("teacherId") UUID teacherId, @Param("eventId") String eventId);
    List<LessonHistoryEntry> findAllByTeacherIdOrderByStartsAtAsc(UUID teacherId);
    List<LessonHistoryEntry> findAllByTeacherIdAndDeletedAtIsNullOrderByStartsAtAsc(UUID teacherId);
    List<LessonHistoryEntry> findAllByStudentIdAndDeletedAtIsNullOrderByStartsAtDesc(UUID studentId);

    List<LessonHistoryEntry> findAllByTeacherIdAndStudentIdAndDeletedAtIsNullAndStartsAtAfterOrderByStartsAtAsc(
            UUID teacherId, UUID studentId, Instant startsAfter);

    List<LessonHistoryEntry> findAllByParticipantStudentIdsContainingAndDeletedAtIsNullOrderByStartsAtDesc(
            String studentId);

    List<LessonHistoryEntry> findAllByGroupIdAndDeletedAtIsNullOrderByStartsAtDesc(UUID groupId);
    boolean existsByGroupIdAndDeletedAtIsNullAndEndsAtAfter(UUID groupId, Instant endsAfter);
}
