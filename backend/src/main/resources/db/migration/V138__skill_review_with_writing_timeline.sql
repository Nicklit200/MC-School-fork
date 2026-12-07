-- Skill review version 2 sees when the pupil wrote (on the transcript's clock)
-- and which other pupils were in the room. Before, most written work came back
-- as "unclear" and no percentage moved.
--
-- Every reviewed lesson is queued once more, oldest first. Earlier rows stay in
-- place until the new result replaces them, so a parent's lesson recap is not
-- lost if the provider fails. New observations supersede the old ones; nothing
-- is edited or deleted, and automatic scoring never lowers a percentage, so
-- values a teacher set by hand stay.
ALTER TABLE post_lesson_skill_review_students
    ADD COLUMN analysis_version INTEGER NOT NULL DEFAULT 1;

UPDATE post_lesson_skill_review_jobs
SET state='QUEUED',attempts=0,failure_code=NULL,worker_id=NULL,lease_until=NULL,
    finished_at=NULL,processed_students=0,updated_at=now()
WHERE state IN ('DONE','PARTIAL','FAILED');
