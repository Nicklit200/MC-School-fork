-- Teacher choice per pupil: may the 09:00 job generate a personal workbook automatically?
-- No row means the default: automatic generation stays on.
CREATE TABLE student_morning_workbook_settings (
  student_id UUID PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  auto_generate BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- A job started by the teacher ("Создать сейчас") still runs for a pupil with automatic generation off.
ALTER TABLE morning_personal_workbook_jobs ADD COLUMN manual BOOLEAN NOT NULL DEFAULT FALSE;
