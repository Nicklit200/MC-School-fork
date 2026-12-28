-- Lesson recordings made in the teacher's browser and uploaded in parts straight to object
-- storage (the service for independent teachers). Provider (Egress) recordings are unchanged.
ALTER TABLE online_class_recordings
    ADD COLUMN source VARCHAR(10) NOT NULL DEFAULT 'EGRESS'
        CONSTRAINT online_class_recordings_source_check CHECK (source IN ('EGRESS', 'BROWSER')),
    ADD COLUMN upload_id VARCHAR(1024),
    -- Bytes already lying in storage while the upload is open; they count towards the limits.
    ADD COLUMN uploaded_bytes BIGINT NOT NULL DEFAULT 0,
    ADD COLUMN last_activity_at TIMESTAMPTZ,
    -- Off until the teacher decides otherwise: a group recording may hold other pupils' talk.
    ADD COLUMN shared_with_pupils BOOLEAN NOT NULL DEFAULT FALSE,
    -- The browser vanished and the server finished the upload with the parts it had.
    ADD COLUMN incomplete BOOLEAN NOT NULL DEFAULT FALSE;

CREATE INDEX idx_online_class_recordings_open_uploads
    ON online_class_recordings(last_activity_at) WHERE upload_id IS NOT NULL;

CREATE TABLE lesson_recording_settings (
    teacher_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    -- Recording is automatic unless the teacher prefers to press the button.
    auto_record BOOLEAN NOT NULL DEFAULT TRUE,
    -- The teacher confirmed having the parents' consent for minors.
    guardian_consent_at TIMESTAMPTZ,
    -- NULL means the platform default; a tariff can set its own values.
    retention_days INTEGER CHECK (retention_days BETWEEN 1 AND 365),
    quota_bytes BIGINT CHECK (quota_bytes >= 0),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE lesson_recording_consents (
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    granted BOOLEAN NOT NULL,
    decided_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (teacher_id, student_id)
);
