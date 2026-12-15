ALTER TABLE users ADD COLUMN student_generation_prompt TEXT;
ALTER TABLE users ADD COLUMN german_only_materials BOOLEAN NOT NULL DEFAULT FALSE;

-- Requested German-only pilot, scoped to the exact existing pupil accounts.
UPDATE users
SET student_generation_prompt = 'Erstelle alle Arbeitsblätter, Hausaufgaben, Aufgabenstellungen, Überschriften, Erklärungen, Hinweise, Beispiele und Diagrammbeschriftungen ausschließlich auf Deutsch. Verwende niemals Russisch oder gemischte Sprachen, auch nicht bei den Hausaufgaben der ersten vier Tage. Passe die Aufgaben an den individuellen Lernstand und die tatsächlich behandelten Themen an.',
    german_only_materials = TRUE
WHERE role = 'STUDENT'
  AND id IN ('fbcecb8b-7820-49c0-a851-e274d4d995d5', 'a9cd1a43-530b-4a25-a4cf-c275726c2e15');
