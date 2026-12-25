-- Matvei gets the school owner's full version (see FullVersionTeachers).
-- Nothing happens in a database that has no such teacher.
INSERT INTO teacher_features(teacher_id, feature, enabled)
SELECT u.id, f.feature, TRUE
FROM users u CROSS JOIN (VALUES ('WORKBOOK_AUTO_SOLUTIONS'), ('HOMEWORK_AUTO_CHECK')) AS f(feature)
WHERE u.id = '9c263c24-fbfe-44bf-bb22-950609070b5e' AND u.role = 'TEACHER'
ON CONFLICT (teacher_id, feature) DO UPDATE SET enabled = TRUE, enabled_at = now();

UPDATE users SET ai_lesson_pilot_enabled = TRUE
WHERE id = '9c263c24-fbfe-44bf-bb22-950609070b5e' AND role = 'TEACHER';
