-- Spoken notes of the owner about his own game, made while he plays. See com.mcschool.flashcard.sever.notes.
CREATE TABLE sever_notes (
    id UUID PRIMARY KEY,
    -- site: by his sign-in. link: from a phone he has paired once.
    source VARCHAR(4) NOT NULL CHECK (source IN ('site', 'link')),
    audio BYTEA NOT NULL,
    mime VARCHAR(100) NOT NULL,
    seconds DOUBLE PRECISION NOT NULL,
    info TEXT NOT NULL,
    save TEXT,
    pictures BYTEA[] NOT NULL DEFAULT '{}',
    -- His words, written down by the developer.
    said TEXT,
    state VARCHAR(4) NOT NULL DEFAULT 'new' CHECK (state IN ('new', 'read', 'done')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT clock_timestamp(),
    done_at TIMESTAMPTZ
);
-- Sound is packed already, a second try would only cost time.
ALTER TABLE sever_notes ALTER COLUMN audio SET STORAGE EXTERNAL;
-- Sent again because the answer got lost on the way: still one note.
CREATE UNIQUE INDEX sever_notes_once ON sever_notes (sha256(audio));
CREATE INDEX sever_notes_by_time ON sever_notes (created_at);

-- Only hashes here: neither a cookie nor a code can be read from the database.
CREATE TABLE sever_note_phones (
    token_hash VARCHAR(64) PRIMARY KEY,
    label VARCHAR(40) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    seen_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE sever_note_codes (
    code_hash VARCHAR(64) PRIMARY KEY,
    expires_at TIMESTAMPTZ NOT NULL,
    used_at TIMESTAMPTZ
);
