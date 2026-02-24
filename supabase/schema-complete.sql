-- Script SQL complet pour créer toute la base de données
-- Exécutez ce script dans l'éditeur SQL de Supabase

-- Enable UUID extension
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- Create Clubs table
CREATE TABLE IF NOT EXISTS clubs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  nom VARCHAR(255) NOT NULL,
  adresse TEXT,
  logo TEXT,
  whatsapp_number VARCHAR(20),
  api_key VARCHAR(255) UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create Courses table (DOIT être créée AVANT incidents)
CREATE TABLE IF NOT EXISTS courses (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name VARCHAR(255) NOT NULL,
  hole_count INTEGER NOT NULL CHECK (hole_count > 0 AND hole_count <= 18),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Create Incidents table (après courses)
CREATE TABLE IF NOT EXISTS incidents (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  course_id UUID REFERENCES courses(id) ON DELETE CASCADE,
  hole_number INTEGER CHECK (hole_number >= 1),
  loop VARCHAR(10) CHECK (loop IN ('Aller', 'Retour')),
  category VARCHAR(50),
  description TEXT,
  photo_url TEXT,
  priority VARCHAR(10) NOT NULL CHECK (priority IN ('Low', 'Medium', 'High', 'Critical')),
  status VARCHAR(20) DEFAULT 'Open',
  reported_by VARCHAR(20),
  resolved_at TIMESTAMP WITH TIME ZONE
);

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_courses_club_id ON courses(club_id);
CREATE INDEX IF NOT EXISTS idx_courses_is_active ON courses(is_active);
CREATE INDEX IF NOT EXISTS idx_incidents_club_id ON incidents(club_id);
CREATE INDEX IF NOT EXISTS idx_incidents_course_id ON incidents(course_id);
CREATE INDEX IF NOT EXISTS idx_incidents_status ON incidents(status);
CREATE INDEX IF NOT EXISTS idx_incidents_created_at ON incidents(created_at DESC);

-- Create function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create triggers
DROP TRIGGER IF EXISTS update_clubs_updated_at ON clubs;
CREATE TRIGGER update_clubs_updated_at BEFORE UPDATE ON clubs
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_courses_updated_at ON courses;
CREATE TRIGGER update_courses_updated_at BEFORE UPDATE ON courses
    FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- Insert default club
INSERT INTO clubs (id, nom, adresse, api_key)
VALUES ('00000000-0000-0000-0000-000000000001'::uuid, 'Golf de Résonance', 'Adresse du golf', 'default-api-key')
ON CONFLICT (id) DO NOTHING;

-- Insert default courses (DOIT être fait AVANT d'insérer des incidents)
INSERT INTO courses (id, club_id, name, hole_count, is_active)
VALUES 
  ('10000000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 'L''Océan', 18, true),
  ('10000000-0000-0000-0000-000000000002'::uuid, '00000000-0000-0000-0000-000000000001'::uuid, 'La Forêt', 9, true)
ON CONFLICT (id) DO NOTHING;

-- Enable Realtime (optionnel - décommentez si nécessaire)
-- ALTER PUBLICATION supabase_realtime ADD TABLE courses;
-- ALTER PUBLICATION supabase_realtime ADD TABLE incidents;

