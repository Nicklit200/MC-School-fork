ALTER TABLE users
    ADD COLUMN student_homework_prompt TEXT;

-- Move the former opt-in out of general learning notes. Keep unrelated notes.
UPDATE users
SET student_homework_prompt = 'Все 7 дней полностью на немецком языке.',
    learning_notes = NULLIF(btrim(regexp_replace(
        replace(learning_notes, E'\r\n', E'\n'),
        '(?n)^[[:blank:]]*\[HOMEWORK_DE_ALL\][[:blank:]]*$', '', 'g'), E'\n'), '')
WHERE role = 'STUDENT' AND learning_notes ~ '(?n)^[[:blank:]]*\[HOMEWORK_DE_ALL\][[:space:]]*$';

-- Move the previously generated language note into the editable prompt.
UPDATE users
SET student_homework_prompt = student_homework_prompt || E'\nЗаголовки, условия, инструкции, объяснения, примеры и подсказки для ученика только по-немецки, без русского перевода. Сохранить обычную структуру и объём каждого дня.',
    learning_notes = NULL
WHERE student_homework_prompt IS NOT NULL AND learning_notes LIKE
    'Домашняя работа %, в том числе автоматически созданная после урока, все 7 дней полностью на немецком языке. Заголовки, условия, инструкции, объяснения, примеры и подсказки для ученика % только по-немецки, без русского перевода. Сохранить обычную структуру и объём каждого дня.'
    AND learning_notes NOT LIKE E'%\n%';
