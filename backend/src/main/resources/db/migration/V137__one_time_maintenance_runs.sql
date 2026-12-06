-- Records one-time maintenance jobs so that each runs exactly once,
-- even when several application instances start at the same time.
CREATE TABLE IF NOT EXISTS one_time_maintenance_runs (
    name VARCHAR(80) PRIMARY KEY,
    finished_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    detail VARCHAR(400)
);
