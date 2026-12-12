ALTER TABLE online_classes
    ADD COLUMN transcription_heartbeat_at TIMESTAMPTZ,
    ADD COLUMN transcription_audio_at TIMESTAMPTZ,
    ADD COLUMN transcription_attempt_at TIMESTAMPTZ,
    ADD COLUMN transcription_recovery_attempts INTEGER NOT NULL DEFAULT 0,
    ADD COLUMN transcription_language_hints VARCHAR(255);
-- Rolling deploy grace: give already-connected workers time to report health.
UPDATE online_classes SET transcription_attempt_at=now(),transcription_state='STARTING'
WHERE status='LIVE' AND transcription_state IN ('ACTIVE','STARTING');
