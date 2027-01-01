-- The saved games of «Северный рубеж» (frontend/sever): a copy on the server, so that a game is not lost with the browser that holds
-- it. Nobody needs an account for it: whoever has the code of a save may read and write it. The code itself is nowhere in here, only
-- its SHA-256. See SECURITY.md. No table that existed before is touched.
CREATE TABLE sever_saves (
    id         UUID PRIMARY KEY,
    -- Counts the versions. A phone that knows an older one does not overwrite this one without asking.
    rev        BIGINT NOT NULL,
    -- Exactly the text the game has sent.
    data       TEXT NOT NULL,
    -- What another phone shows of this game before it is loaded.
    name       VARCHAR(24) NOT NULL,
    level      SMALLINT NOT NULL,
    title      VARCHAR(60) NOT NULL,
    saved_at   TIMESTAMPTZ NOT NULL,
    -- The last day on which somebody has read or written it.
    touched_on DATE NOT NULL DEFAULT CURRENT_DATE,
    -- The account it is bound to, if it is bound to one. The newest binding of an account counts.
    owner_id   UUID,
    bound_at   TIMESTAMPTZ
);
CREATE INDEX ix_sever_saves_touched ON sever_saves(touched_on);
CREATE INDEX ix_sever_saves_owner ON sever_saves(owner_id, bound_at DESC) WHERE owner_id IS NOT NULL;

-- One game may have several codes: the one it was made with, and one for every device on which its owner has signed in. So a new code
-- never shuts out the phone that still has an older one.
CREATE TABLE sever_save_codes (
    code_hash   VARCHAR(64) PRIMARY KEY,
    save_id     UUID NOT NULL REFERENCES sever_saves(id) ON DELETE CASCADE,
    for_account BOOLEAN NOT NULL DEFAULT FALSE,
    used_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_sever_save_codes_save ON sever_save_codes(save_id);

-- What a save was before it was overwritten, the newest six. To bring one back by hand, copy it over the save and count rev of the save
-- up by one: then the next phone is asked which of the two games it wants to keep.
CREATE TABLE sever_save_backups (
    id       BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
    save_id  UUID NOT NULL REFERENCES sever_saves(id) ON DELETE CASCADE,
    rev      BIGINT NOT NULL,
    data     TEXT NOT NULL,
    name     VARCHAR(24) NOT NULL,
    level    SMALLINT NOT NULL,
    title    VARCHAR(60) NOT NULL,
    saved_at TIMESTAMPTZ NOT NULL,
    kept_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX ix_sever_save_backups_save ON sever_save_backups(save_id, id DESC);
