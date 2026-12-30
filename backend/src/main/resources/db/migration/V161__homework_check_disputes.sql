-- A pupil or a parent disagrees with one task of a homework check. The teacher's side is not shown yet.
-- task_index is the position in homework_checks.tasks. A new check of the homework clears its disputes.
CREATE TABLE homework_check_disputes (
    homework_id UUID NOT NULL REFERENCES homework_checks(homework_id) ON DELETE CASCADE,
    task_index  INTEGER NOT NULL,
    raised_by   VARCHAR(16) NOT NULL,
    user_id     UUID REFERENCES users(id) ON DELETE SET NULL,
    comment     VARCHAR(500),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (homework_id, task_index)
);
