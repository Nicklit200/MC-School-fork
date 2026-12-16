-- Live progress of a personal workbook job, shown in the pupil's row on the lesson page.
ALTER TABLE morning_personal_workbook_jobs ADD COLUMN phase TEXT;
ALTER TABLE morning_personal_workbook_jobs ADD COLUMN phase_at TIMESTAMPTZ;
ALTER TABLE morning_personal_workbook_jobs ADD COLUMN started_at TIMESTAMPTZ;
ALTER TABLE morning_personal_workbook_jobs ADD COLUMN tasks_written INTEGER;
