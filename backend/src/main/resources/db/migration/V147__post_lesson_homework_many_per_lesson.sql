-- A teacher may give homework from the same finished lesson more than once
-- (other days, other start date). Each request is its own job; the newest
-- one is what the lesson's status and review show.
ALTER TABLE post_lesson_homework_jobs DROP CONSTRAINT IF EXISTS post_lesson_homework_jobs_class_id_key;
CREATE INDEX IF NOT EXISTS idx_post_lesson_homework_jobs_class_created
    ON post_lesson_homework_jobs (class_id, created_at DESC);

-- Any schedule: up to 14 homework pieces, on the dates the teacher chose
-- (every other day, two a day, ...). Empty means consecutive days from start_date.
ALTER TABLE post_lesson_homework_jobs ADD COLUMN IF NOT EXISTS schedule_json TEXT;
ALTER TABLE post_lesson_homework_jobs DROP CONSTRAINT IF EXISTS post_lesson_homework_jobs_days_check;
ALTER TABLE post_lesson_homework_jobs ADD CONSTRAINT post_lesson_homework_jobs_days_check CHECK (days BETWEEN 1 AND 14);
