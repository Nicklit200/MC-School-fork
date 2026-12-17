-- AI check of a handed-in homework: how many tasks are right and which ones are wrong.
-- One row per homework; it belongs to the submission it checked (submitted_at).
CREATE TABLE homework_checks (
    homework_id  UUID PRIMARY KEY REFERENCES homeworks(id) ON DELETE CASCADE,
    state        VARCHAR(16) NOT NULL,
    correct      INTEGER,
    total        INTEGER,
    tasks        JSONB,
    submitted_at TIMESTAMPTZ,
    checked_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
