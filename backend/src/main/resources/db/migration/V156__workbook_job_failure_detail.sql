-- Which mathematical checks failed and why (positions and fixed reasons only, no task text),
-- so the author of the worksheet can correct exactly those and try again.
ALTER TABLE workbook_generation_jobs ADD COLUMN failure_detail VARCHAR(1600);
