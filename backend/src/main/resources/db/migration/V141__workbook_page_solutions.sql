-- Teacher-only "how to solve" text per workbook PDF page, written by ChatGPT through MCP.
-- scope_key is the pupil id for a personal workbook or 'COMMON' for the lesson workbook.
-- source_version ties the text to the exact workbook upload; a newer upload hides it.
CREATE TABLE workbook_page_solutions (
  teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  event_id VARCHAR(255) NOT NULL,
  scope_key VARCHAR(64) NOT NULL,
  source VARCHAR(16) NOT NULL CHECK (source IN ('PERSONAL','COMMON')),
  source_version BIGINT NOT NULL,
  page_number INTEGER NOT NULL CHECK (page_number BETWEEN 1 AND 1000),
  solution TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  PRIMARY KEY (teacher_id,event_id,scope_key,page_number)
);
