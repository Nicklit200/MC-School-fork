-- Kolyn generated_app: versioned, immutable source of model-written mini applications.
-- The board stores only a reference (version id) plus the small current state in its annotation log.

CREATE TABLE kolyn_generated_apps (
    id uuid PRIMARY KEY,
    class_id uuid NOT NULL REFERENCES online_classes(id) ON DELETE CASCADE,
    teacher_id uuid NOT NULL REFERENCES users(id),
    created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ix_kolyn_generated_apps_class ON kolyn_generated_apps(class_id, teacher_id);

CREATE TABLE kolyn_generated_app_versions (
    id uuid PRIMARY KEY,
    app_id uuid NOT NULL REFERENCES kolyn_generated_apps(id) ON DELETE CASCADE,
    version_no integer NOT NULL CHECK (version_no >= 1),
    parent_version_id uuid REFERENCES kolyn_generated_app_versions(id),
    worksheet_id uuid REFERENCES kolin_worksheets(id),
    status varchar(24) NOT NULL CHECK (status IN ('GENERATING','PENDING_VALIDATION','VALID','INVALID','FAILED')),
    request_kind varchar(8) NOT NULL CHECK (request_kind IN ('CREATE','EDIT','REPAIR')),
    request_text text,
    repair_attempt integer NOT NULL DEFAULT 0 CHECK (repair_attempt BETWEEN 0 AND 5),
    runtime_version varchar(16) NOT NULL,
    title varchar(160),
    libraries varchar(64),
    source_json text,
    source_sha256 varchar(64),
    source_bytes integer,
    validation_report text,
    failure_code varchar(48),
    confirmed_at timestamptz,
    created_at timestamptz NOT NULL DEFAULT now(),
    updated_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_kolyn_generated_app_version UNIQUE (app_id, version_no)
);
CREATE INDEX ix_kolyn_generated_app_versions_worksheet ON kolyn_generated_app_versions(worksheet_id, version_no);

-- Source is write-once. A confirmed version can never change status or lose its confirmation.
CREATE FUNCTION kolyn_generated_app_version_immutable() RETURNS trigger AS $$
BEGIN
    IF OLD.source_json IS NOT NULL AND (NEW.source_json IS DISTINCT FROM OLD.source_json
            OR NEW.source_sha256 IS DISTINCT FROM OLD.source_sha256
            OR NEW.runtime_version IS DISTINCT FROM OLD.runtime_version
            OR NEW.libraries IS DISTINCT FROM OLD.libraries) THEN
        RAISE EXCEPTION 'Generated app source is immutable';
    END IF;
    IF OLD.confirmed_at IS NOT NULL AND (NEW.confirmed_at IS DISTINCT FROM OLD.confirmed_at
            OR NEW.status IS DISTINCT FROM OLD.status) THEN
        RAISE EXCEPTION 'Confirmed generated app version is immutable';
    END IF;
    IF NEW.app_id IS DISTINCT FROM OLD.app_id OR NEW.version_no IS DISTINCT FROM OLD.version_no THEN
        RAISE EXCEPTION 'Generated app version identity is immutable';
    END IF;
    RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER trg_kolyn_generated_app_version_immutable
    BEFORE UPDATE ON kolyn_generated_app_versions
    FOR EACH ROW EXECUTE FUNCTION kolyn_generated_app_version_immutable();

-- One confirmed placement per version and board. Repeated confirmation returns this receipt.
CREATE TABLE kolyn_generated_app_placements (
    id uuid PRIMARY KEY,
    version_id uuid NOT NULL REFERENCES kolyn_generated_app_versions(id) ON DELETE CASCADE,
    class_id uuid NOT NULL REFERENCES online_classes(id) ON DELETE CASCADE,
    teacher_id uuid NOT NULL REFERENCES users(id),
    target_id varchar(255) NOT NULL,
    student_id uuid REFERENCES users(id),
    document_id uuid NOT NULL,
    operation_id uuid NOT NULL,
    page_number integer NOT NULL CHECK (page_number BETWEEN 1 AND 1000),
    created_at timestamptz NOT NULL DEFAULT now(),
    CONSTRAINT uq_kolyn_generated_app_placement UNIQUE (version_id, target_id)
);
CREATE INDEX ix_kolyn_generated_app_placements_class ON kolyn_generated_app_placements(class_id, version_id);

-- Per provider request accounting. No prompts, source or raw provider responses are stored here.
CREATE TABLE kolyn_generated_app_usage_events (
    id uuid PRIMARY KEY,
    version_id uuid NOT NULL REFERENCES kolyn_generated_app_versions(id) ON DELETE CASCADE,
    class_id uuid NOT NULL REFERENCES online_classes(id) ON DELETE CASCADE,
    teacher_id uuid NOT NULL REFERENCES users(id),
    request_kind varchar(8) NOT NULL,
    state varchar(16) NOT NULL DEFAULT 'STARTED' CHECK (state IN ('STARTED','SUCCEEDED','FAILED')),
    failure_code varchar(48),
    model_name varchar(128),
    response_id varchar(128),
    input_tokens bigint CHECK (input_tokens IS NULL OR input_tokens >= 0),
    cached_input_tokens bigint CHECK (cached_input_tokens IS NULL OR cached_input_tokens >= 0),
    output_tokens bigint CHECK (output_tokens IS NULL OR output_tokens >= 0),
    reasoning_tokens bigint CHECK (reasoning_tokens IS NULL OR reasoning_tokens >= 0),
    input_price_usd_per_million numeric(16,8),
    cached_input_price_usd_per_million numeric(16,8),
    output_price_usd_per_million numeric(16,8),
    cost_usd numeric(18,10),
    duration_ms bigint,
    created_at timestamptz NOT NULL DEFAULT now(),
    finished_at timestamptz
);
CREATE INDEX ix_kolyn_generated_app_usage_class ON kolyn_generated_app_usage_events(class_id, teacher_id, created_at);
