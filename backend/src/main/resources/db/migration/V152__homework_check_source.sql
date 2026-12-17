-- Who wrote a homework check: the AI, or the teacher by hand (a fallback when the AI check is missing or wrong).
ALTER TABLE homework_checks ADD COLUMN source VARCHAR(16) NOT NULL DEFAULT 'AI';
