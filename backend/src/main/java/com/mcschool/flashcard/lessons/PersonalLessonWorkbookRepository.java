package com.mcschool.flashcard.lessons;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Lock;
import jakarta.persistence.LockModeType;

public interface PersonalLessonWorkbookRepository extends JpaRepository<PersonalLessonWorkbook, UUID> {
    Optional<PersonalLessonWorkbook> findByTeacherIdAndEventIdAndStudentId(UUID teacherId, String eventId, UUID studentId);
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select w from PersonalLessonWorkbook w where w.teacherId = :teacherId and w.eventId = :eventId and w.studentId = :studentId")
    Optional<PersonalLessonWorkbook> lockForPublication(UUID teacherId, String eventId, UUID studentId);

    /** Remove only unused trailing annotation pages of this pupil's open lesson.
     * Written pages, snapshots, other boards and completed lessons are retained. */
    @Modifying(flushAutomatically = true)
    @Query(value = """
            DELETE FROM online_class_annotation_documents d
            USING online_classes c
            WHERE d.class_id = c.id
              AND c.teacher_id = :teacherId AND c.event_id = :eventId
              AND c.status IN ('SCHEDULED', 'LOBBY_OPEN', 'LIVE')
              AND d.target_type = 'WHITEBOARD' AND d.target_id = :targetId
              AND d.page_index >= :pageCount
              AND d.revision = 0 AND d.snapshot_saved_at IS NULL
              AND d.snapshot_object_key IS NULL
              AND NOT EXISTS (SELECT 1 FROM online_class_annotation_events e WHERE e.document_id = d.id)
            """, nativeQuery = true)
    int trimEmptyAnnotationTail(UUID teacherId, String eventId, String targetId, int pageCount);

    interface Metadata {
        UUID getStudentId();
        String getFilename();
        Long getVersion();
        long getWorkbookSizeBytes();
    }

    @Query(value = """
            SELECT student_id AS "studentId", filename, version,
                   octet_length(workbook_pdf) AS "workbookSizeBytes"
            FROM personal_lesson_workbooks
            WHERE teacher_id = :teacherId AND event_id = :eventId
            """, nativeQuery = true)
    List<Metadata> metadata(UUID teacherId, String eventId);

    @Query("select w.version from PersonalLessonWorkbook w where w.teacherId = :teacherId "
            + "and w.eventId = :eventId and w.studentId = :studentId")
    Optional<Long> workbookVersion(UUID teacherId, String eventId, UUID studentId);
}
