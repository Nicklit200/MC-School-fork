CREATE TABLE morning_workbook_native_push (
    teacher_id UUID NOT NULL,
    event_id VARCHAR(255) NOT NULL,
    lesson_date DATE NOT NULL,
    recipient_id UUID NOT NULL,
    device_id UUID NOT NULL,
    event_state VARCHAR(8) NOT NULL CHECK (event_state IN ('READY','FAILED')),
    state VARCHAR(12) NOT NULL DEFAULT 'QUEUED' CHECK (state IN ('QUEUED','SENDING','ACCEPTED','FAILED','SKIPPED')),
    attempts INTEGER NOT NULL DEFAULT 0,
    claim_id UUID,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY(teacher_id,event_id,lesson_date,device_id,event_state)
);
CREATE INDEX morning_workbook_native_push_pending_idx
    ON morning_workbook_native_push (state,lesson_date,updated_at);
