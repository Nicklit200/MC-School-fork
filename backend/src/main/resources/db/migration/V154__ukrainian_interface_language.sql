-- Ukrainian joins German and Russian as an interface language.
ALTER TABLE users DROP CONSTRAINT IF EXISTS users_language_check;
ALTER TABLE users
    ADD CONSTRAINT users_language_check CHECK (preferred_language IN ('DE', 'RU', 'UK'));
