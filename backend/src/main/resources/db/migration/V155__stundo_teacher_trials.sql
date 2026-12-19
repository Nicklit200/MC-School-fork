-- Stundo: a teacher who signs up by themselves starts with a free month.
CREATE TABLE teacher_trials (
    teacher_id UUID PRIMARY KEY REFERENCES users (id) ON DELETE CASCADE,
    trial_ends_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
