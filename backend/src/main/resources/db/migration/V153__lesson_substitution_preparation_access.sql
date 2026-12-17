-- One-occurrence substitution. Canonical lesson and student ownership remain unchanged.
ALTER TABLE online_classes ADD COLUMN instructor_id UUID REFERENCES users(id) ON DELETE SET NULL;
CREATE INDEX online_classes_instructor_idx ON online_classes(instructor_id);
CREATE TABLE lesson_substitution_preparation (
    id UUID PRIMARY KEY,
    source_teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    event_id VARCHAR(255) NOT NULL,
    substitute_teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    class_id UUID NOT NULL REFERENCES online_classes(id) ON DELETE CASCADE,
    created_by UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    created_at TIMESTAMPTZ NOT NULL,
    expires_at TIMESTAMPTZ NOT NULL,
    revoked_at TIMESTAMPTZ,
    revoked_by UUID REFERENCES users(id) ON DELETE SET NULL,
    CHECK (source_teacher_id <> substitute_teacher_id),
    FOREIGN KEY (source_teacher_id, event_id) REFERENCES lesson_history(teacher_id, event_id) ON DELETE CASCADE
);
CREATE UNIQUE INDEX one_substitution_preparation_per_lesson
    ON lesson_substitution_preparation(source_teacher_id, event_id) WHERE revoked_at IS NULL;
CREATE INDEX substitution_preparation_teacher
    ON lesson_substitution_preparation(substitute_teacher_id) WHERE revoked_at IS NULL;
CREATE TABLE lesson_substitution_preparation_pupils (
    grant_id UUID NOT NULL REFERENCES lesson_substitution_preparation(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    PRIMARY KEY (grant_id, student_id)
);
