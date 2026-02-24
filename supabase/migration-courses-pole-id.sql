    -- Associer les parcours (courses) aux pôles
    -- Quand un parcours a un pole_id, le flux WhatsApp proposera parcours + trou pour ce pôle
    ALTER TABLE courses ADD COLUMN IF NOT EXISTS pole_id UUID REFERENCES poles(id) ON DELETE SET NULL;
    CREATE INDEX IF NOT EXISTS idx_courses_pole_id ON courses(pole_id);
