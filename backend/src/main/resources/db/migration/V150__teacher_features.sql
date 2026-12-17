-- Per-teacher feature switches, keyed by the account id (never by name).
-- A row turns the feature on or off for that teacher. Without a row the default applies:
-- WORKBOOK_AUTO_SOLUTIONS is on only for the school owner account, off for everyone else.
CREATE TABLE teacher_features (
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    feature VARCHAR(64) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT TRUE,
    enabled_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (teacher_id, feature)
);

-- Pilot: page solutions instead of a separate answers PDF, school owner account only.
INSERT INTO teacher_features(teacher_id, feature)
SELECT id, 'WORKBOOK_AUTO_SOLUTIONS' FROM users WHERE id = '14e3c7c1-1fc8-41bd-858a-6c20efdd957a'
ON CONFLICT DO NOTHING;
