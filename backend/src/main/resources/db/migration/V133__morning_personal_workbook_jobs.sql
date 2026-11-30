-- The old per-lesson owner jobs remain for audit; they cannot suppress a missing personal workbook.
CREATE TABLE morning_personal_workbook_jobs (
  teacher_id UUID NOT NULL,
  event_id VARCHAR(255) NOT NULL,
  student_id UUID NOT NULL,
  lesson_date DATE NOT NULL,
  state VARCHAR(16) NOT NULL CHECK (state IN ('QUEUED','RUNNING','SUCCEEDED','FAILED','SKIPPED')),
  attempts INTEGER NOT NULL DEFAULT 0,
  claim_id UUID,
  draft_id UUID,
  error_code VARCHAR(128),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (teacher_id,event_id,student_id)
);
CREATE INDEX morning_personal_workbook_jobs_queue_idx
  ON morning_personal_workbook_jobs(lesson_date,state,updated_at);
