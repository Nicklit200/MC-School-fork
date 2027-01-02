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

-- What a save was before it was overwritten: the newest six, and the one that had come furthest. They belong to the save of a code:
--   SELECT b.id, b.rev, b.level, b.title, b.saved_at FROM sever_save_backups b JOIN sever_save_codes c USING (save_id)
--   WHERE c.code_hash = encode(sha256('the twelve digits'), 'hex') ORDER BY b.id;
-- To bring one back by hand, keep what is there now and copy the old one over it, all with one statement. rev goes up by one, and the
-- line of the game gets an entry of its own (see cloud.js in frontend/sever): without that entry a phone that has gone on from there
-- would take it for an old version of its own game. With it, it asks which of the two he wants to keep.
--   WITH old AS (SELECT * FROM sever_save_backups WHERE id = 17),
--        now AS (INSERT INTO sever_save_backups (save_id, rev, data, name, level, title, saved_at)
--                SELECT s.id, s.rev, s.data, s.name, s.level, s.title, s.saved_at FROM sever_saves s, old WHERE s.id = old.save_id)
--   UPDATE sever_saves s SET rev = s.rev + 1, name = old.name, level = old.level, title = old.title, saved_at = now(),
--          data = regexp_replace(old.data, '"line":\{([^{}]+)\}', '"line":{\1,"byhand' || (s.rev + 1) || '":1}')
--   FROM old WHERE s.id = old.save_id;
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
