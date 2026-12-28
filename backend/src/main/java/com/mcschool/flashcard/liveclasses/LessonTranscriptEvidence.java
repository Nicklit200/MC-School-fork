package com.mcschool.flashcard.liveclasses;

/**
 * SQL for educational evidence, not the raw room transcript. A teacher may
 * prepare in a durable room days before a pupil arrives. A room id alone is
 * therefore not a sufficient boundary for the pupil's lesson.
 *
 * Keep authenticated pupil speech, but include teacher speech only from the
 * pupil's first recorded join (or first authenticated speech for old lessons
 * without attendance). This uses persisted ingestion timestamps, not the
 * calendar day or a potentially multi-day room-relative offset. Do not delete
 * the original transcript or prohibit the teacher's preparation entry.
 */
public final class LessonTranscriptEvidence {
    private LessonTranscriptEvidence() {}

    // Parameter order: classroom UUID, pupil UUID, teacher UUID.
    public static final String PUPIL_DIALOGUE = """
            WITH requested AS (
                SELECT CAST(? AS uuid) AS class_id, CAST(? AS uuid) AS pupil_id,
                       CAST(? AS uuid) AS teacher_id
            ), pupil_window AS (
                SELECT r.*, COALESCE(
                    (SELECT min(p.first_joined_at)
                       FROM online_class_participants p
                      WHERE p.class_id=r.class_id AND p.user_id=r.pupil_id
                        AND p.class_role='STUDENT'),
                    (SELECT min(sp.created_at)
                       FROM online_class_transcript_segments sp
                      WHERE sp.class_id=r.class_id AND sp.user_id=r.pupil_id
                        AND length(btrim(sp.text))>0)
                ) AS joined_at
                FROM requested r
            )
            SELECT s.user_id,s.start_ms,s.text
            FROM online_class_transcript_segments s
            JOIN pupil_window w ON w.class_id=s.class_id
            WHERE (s.user_id=w.pupil_id
                OR (s.user_id=w.teacher_id AND s.created_at>=w.joined_at))
            ORDER BY s.start_ms,s.id
            """;

    // Raw automatic archive is not an independent source. In particular a
    // short filtered dialogue must never fall back to the full room archive.
    public static final String HAS_RAW_SEGMENTS = """
            SELECT EXISTS (SELECT 1 FROM online_class_transcript_segments WHERE class_id=?)
            """;
}
