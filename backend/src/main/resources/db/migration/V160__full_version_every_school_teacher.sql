-- Emili and Jeyla get the school owner's full version too (see FullVersionTeachers), including the
-- homework check and the morning lesson preparation. Games stay with the owner.
-- Nothing happens in a database that has no such teachers.
INSERT INTO teacher_features(teacher_id, feature, enabled)
SELECT u.id, f.feature, TRUE
FROM users u CROSS JOIN (VALUES ('WORKBOOK_AUTO_SOLUTIONS'), ('HOMEWORK_AUTO_CHECK')) AS f(feature)
WHERE u.id IN ('b3609402-2c3b-499f-8adf-064a71e31e34', '956688de-5022-438d-a86e-c780ee30921d') AND u.role = 'TEACHER'
ON CONFLICT (teacher_id, feature) DO UPDATE SET enabled = TRUE, enabled_at = now();

UPDATE users SET ai_lesson_pilot_enabled = TRUE
WHERE id IN ('b3609402-2c3b-499f-8adf-064a71e31e34', '956688de-5022-438d-a86e-c780ee30921d') AND role = 'TEACHER';
