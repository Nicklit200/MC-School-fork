-- New homework is student-only; old drafts retain their teacher answer PDFs.
-- Drop the original V108 check by its expression, not a guessed generated name.
DO $$
DECLARE c record;
BEGIN
    FOR c IN SELECT conname FROM pg_constraint
        WHERE conrelid = 'post_lesson_homework_drafts'::regclass
          AND contype = 'c'
          AND pg_get_constraintdef(oid) LIKE '%octet_length(teacher_pdf)%'
    LOOP
        EXECUTE format('ALTER TABLE post_lesson_homework_drafts DROP CONSTRAINT %I', c.conname);
    END LOOP;
END $$;
ALTER TABLE post_lesson_homework_drafts
    ADD CONSTRAINT homework_draft_teacher_pdf_optional
    CHECK (octet_length(teacher_pdf) BETWEEN 0 AND 15728640);
