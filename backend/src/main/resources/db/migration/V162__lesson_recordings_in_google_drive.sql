-- Lesson recordings go to Google Drive instead of object storage: the school's recordings to the
-- Drive an administrator connects, an independent teacher's recordings to that teacher's own Drive.
-- This database keeps metadata only. Everything is off until it is switched on.
ALTER TABLE online_class_recordings
    ADD COLUMN drive_file_id VARCHAR(128),
    -- Whose Google Drive holds the file.
    ADD COLUMN drive_owner_id UUID REFERENCES users(id) ON DELETE SET NULL,
    -- Holds the upload session address of Google, which is longer than an S3 upload id.
    ALTER COLUMN upload_id TYPE VARCHAR(2048);

-- A teacher records only when this is set: by an administrator on the school site, by the teacher
-- in the service for independent teachers.
ALTER TABLE lesson_recording_settings ADD COLUMN allowed BOOLEAN NOT NULL DEFAULT FALSE;

-- The school's general switch.
CREATE TABLE lesson_recording_policy (
    id BOOLEAN PRIMARY KEY DEFAULT TRUE CHECK (id),
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
INSERT INTO lesson_recording_policy(id) VALUES (TRUE);

-- A row says that the teacher holds this pupil's consent to being recorded.
CREATE TABLE lesson_recording_pupils (
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    allowed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (teacher_id, student_id)
);

-- A connected Google Drive. The token never leaves the server.
CREATE TABLE lesson_recording_drives (
    user_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    -- The school's one Drive (connected by an administrator), not a teacher's own.
    school BOOLEAN NOT NULL DEFAULT FALSE,
    refresh_token TEXT,
    account_email VARCHAR(320),
    oauth_state VARCHAR(80),
    oauth_state_expires_at TIMESTAMPTZ,
    connected_at TIMESTAMPTZ
);
CREATE UNIQUE INDEX uq_lesson_recording_school_drive ON lesson_recording_drives(school) WHERE school AND refresh_token IS NOT NULL;
CREATE UNIQUE INDEX uq_lesson_recording_drive_state ON lesson_recording_drives(oauth_state) WHERE oauth_state IS NOT NULL;

-- Folders this site made in a Drive, so that it finds them again (it can only see its own files).
CREATE TABLE lesson_recording_drive_folders (
    user_id UUID NOT NULL REFERENCES lesson_recording_drives(user_id) ON DELETE CASCADE,
    path VARCHAR(600) NOT NULL,
    folder_id VARCHAR(128) NOT NULL,
    PRIMARY KEY (user_id, path)
);
