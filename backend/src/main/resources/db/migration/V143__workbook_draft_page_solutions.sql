-- Teacher-only notes mapped to the final checked pupil PDF pages.
ALTER TABLE lesson_pdf_drafts ADD COLUMN page_solutions_json TEXT;
