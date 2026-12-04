-- An outbound WhatsApp click is a contact attempt, not a confirmed lead.
CREATE TABLE whatsapp_lead_attempts (
    id UUID PRIMARY KEY,
    session_id VARCHAR(80) UNIQUE,
    grade VARCHAR(80),
    school_type VARCHAR(120),
    subject VARCHAR(120),
    goal VARCHAR(500),
    priority VARCHAR(500),
    evidence VARCHAR(24) NOT NULL CHECK (evidence IN ('CLICK','LEGACY_INTERACTION')),
    decision VARCHAR(20) NOT NULL DEFAULT 'PENDING' CHECK (decision IN ('PENDING','NO_MESSAGE','CONFIRMED')),
    lead_id UUID REFERENCES trial_leads(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
);
CREATE INDEX idx_whatsapp_attempt_decision_created ON whatsapp_lead_attempts (decision, created_at DESC);
ALTER TABLE trial_leads ADD COLUMN contact_channel VARCHAR(40);
-- Older FIRST_INTERACTION can be pointer-down, not proof of navigation.
INSERT INTO whatsapp_lead_attempts (id, session_id, grade, school_type, subject, goal, priority, evidence, created_at)
SELECT DISTINCT ON (e.session_id) md5('whatsapp:' || e.session_id)::uuid, e.session_id,
       v.grade, v.school_type, v.subject, v.goal, v.priority, 'LEGACY_INTERACTION', e.created_at
FROM site_visit_events e
JOIN site_visits v ON v.session_id=e.session_id
WHERE e.event='FIRST_INTERACTION'
  AND e.interaction_label ILIKE '%https://wa.me/%'
  AND NOT EXISTS (SELECT 1 FROM trial_leads l WHERE l.client_id=e.session_id)
ORDER BY e.session_id, e.created_at
ON CONFLICT DO NOTHING;
