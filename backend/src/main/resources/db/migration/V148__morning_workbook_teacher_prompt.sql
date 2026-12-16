-- Teacher's own prompt and task count for a workbook started by hand from the lesson page.
ALTER TABLE morning_personal_workbook_jobs ADD COLUMN teacher_prompt TEXT;
ALTER TABLE morning_personal_workbook_jobs ADD COLUMN task_count INTEGER;
