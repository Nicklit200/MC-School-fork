-- Old contact attempts remain unconsented; never backfill advertising identifiers.
ALTER TABLE whatsapp_lead_attempts
    ADD COLUMN meta_marketing_consent BOOLEAN NOT NULL DEFAULT FALSE,
    ADD COLUMN meta_fbp VARCHAR(500),
    ADD COLUMN meta_fbc VARCHAR(500),
    ADD COLUMN meta_event_source_url VARCHAR(2000),
    ADD COLUMN meta_consent_at TIMESTAMPTZ,
    ADD COLUMN meta_revoked_at TIMESTAMPTZ;
