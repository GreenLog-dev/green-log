-- Ajout pole_id, course_id, hole_number au flux WhatsApp (quand parcours associés au pôle)
ALTER TABLE whatsapp_flow_state ADD COLUMN IF NOT EXISTS pole_id UUID REFERENCES poles(id) ON DELETE SET NULL;
ALTER TABLE whatsapp_flow_state ADD COLUMN IF NOT EXISTS course_id UUID REFERENCES courses(id) ON DELETE SET NULL;
ALTER TABLE whatsapp_flow_state ADD COLUMN IF NOT EXISTS hole_number INTEGER;
