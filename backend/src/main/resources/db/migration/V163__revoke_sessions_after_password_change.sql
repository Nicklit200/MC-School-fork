-- Sign-ins older than the last password change stop working. NULL: never changed since this was added.
ALTER TABLE users ADD COLUMN credentials_changed_at TIMESTAMPTZ;
