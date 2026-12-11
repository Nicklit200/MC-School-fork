-- One photo or document attached to a class chat message. Bytes live beside
-- the message so the lesson's access rules cover them; a deleted message loses
-- its file.
CREATE TABLE online_class_message_attachments (
    id UUID PRIMARY KEY,
    message_id UUID NOT NULL UNIQUE REFERENCES online_class_messages(id) ON DELETE CASCADE,
    file_name VARCHAR(200) NOT NULL,
    -- Decided by the server from the file's own bytes or its extension, never
    -- taken from the uploader.
    content_type VARCHAR(100) NOT NULL,
    size_bytes BIGINT NOT NULL CHECK (size_bytes > 0),
    data BYTEA NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
