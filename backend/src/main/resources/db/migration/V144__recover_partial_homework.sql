-- Old PUBLISHED jobs assigned every saved draft in a single transaction.
-- Preserve their publication checkpoints even if a teacher later edits a worksheet.
ALTER TABLE post_lesson_homework_drafts ADD COLUMN published_at TIMESTAMPTZ;
ALTER TABLE post_lesson_homework_jobs ADD COLUMN automatic_repair_attempts INTEGER NOT NULL DEFAULT 0
    CHECK (automatic_repair_attempts BETWEEN 0 AND 1);
UPDATE post_lesson_homework_drafts d
SET published_at=COALESCE(j.finished_at,j.updated_at)
FROM post_lesson_homework_jobs j
WHERE d.job_id=j.id AND j.state='PUBLISHED';
-- Historic partials require explicit retry rather than bulk regeneration.
UPDATE post_lesson_homework_jobs
SET state='FAILED',failure_code='HOMEWORK_PARTIAL_PUBLICATION',
    automatic_repair_attempts=1,updated_at=now()
WHERE state='PUBLISHED' AND expected_files>0 AND generated_files<expected_files;
