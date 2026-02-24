-- =============================================================================
-- Migration Multi-Tenancy GreenLog
-- Golfs, Profiles, golf_id sur incidents, RLS
-- =============================================================================

-- 1. Table golfs (tenant principal)
CREATE TABLE IF NOT EXISTS golfs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  name VARCHAR(255) NOT NULL,
  slug VARCHAR(100) NOT NULL UNIQUE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_golfs_slug ON golfs(slug);

-- 2. Table profiles (lié à auth.users, golf_id, role)
CREATE TABLE IF NOT EXISTS profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  golf_id UUID REFERENCES golfs(id) ON DELETE SET NULL,
  email VARCHAR(255) NOT NULL,
  role VARCHAR(20) NOT NULL CHECK (role IN ('super-admin', 'manager')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Le super-admin n'a pas de golf_id (il voit tout)
ALTER TABLE profiles DROP CONSTRAINT IF EXISTS chk_manager_has_golf;
ALTER TABLE profiles ADD CONSTRAINT chk_manager_has_golf 
  CHECK (
    (role = 'super-admin' AND golf_id IS NULL) OR
    (role = 'manager' AND golf_id IS NOT NULL)
  );

CREATE INDEX IF NOT EXISTS idx_profiles_golf_id ON profiles(golf_id);
CREATE INDEX IF NOT EXISTS idx_profiles_role ON profiles(role);

-- 3. Ajouter golf_id aux clubs (chaque club appartient à un golf)
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS golf_id UUID REFERENCES golfs(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_clubs_golf_id ON clubs(golf_id);

-- 4. Ajouter golf_id aux incidents (obligatoire pour RLS)
ALTER TABLE incidents ADD COLUMN IF NOT EXISTS golf_id UUID REFERENCES golfs(id) ON DELETE CASCADE;
CREATE INDEX IF NOT EXISTS idx_incidents_golf_id ON incidents(golf_id);

-- 5. Créer le golf par défaut et migrer les données existantes
INSERT INTO golfs (id, name, slug)
VALUES ('a0000000-0000-0000-0000-000000000001'::uuid, 'Golf de Résonance', 'golf-resonance')
ON CONFLICT (id) DO NOTHING;

-- Lier le club par défaut au golf
UPDATE clubs 
SET golf_id = 'a0000000-0000-0000-0000-000000000001'::uuid 
WHERE id = '00000000-0000-0000-0000-000000000001'::uuid
  AND golf_id IS NULL;

-- Mettre à jour tous les incidents existants avec le golf_id du club
UPDATE incidents i
SET golf_id = c.golf_id
FROM clubs c
WHERE i.club_id = c.id AND i.golf_id IS NULL AND c.golf_id IS NOT NULL;

-- Pour les incidents dont le club n'a pas encore de golf_id, utiliser le golf par défaut
UPDATE incidents
SET golf_id = 'a0000000-0000-0000-0000-000000000001'::uuid
WHERE golf_id IS NULL;

-- Rendre golf_id obligatoire sur incidents
ALTER TABLE incidents ALTER COLUMN golf_id SET NOT NULL;

-- 6. RLS - Row Level Security

-- Activer RLS sur les tables
ALTER TABLE golfs ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE incidents ENABLE ROW LEVEL SECURITY;
ALTER TABLE clubs ENABLE ROW LEVEL SECURITY;

-- Politique profiles : l'utilisateur ne peut voir que son propre profil
DROP POLICY IF EXISTS "Users can view own profile" ON profiles;
CREATE POLICY "Users can view own profile" ON profiles
  FOR SELECT USING (auth.uid() = id);

-- Politique golfs : super-admin voit tout, manager voit uniquement son golf
DROP POLICY IF EXISTS "Golfs visibility by role" ON golfs;
CREATE POLICY "Golfs visibility by role" ON golfs
  FOR SELECT USING (
    EXISTS (
      SELECT 1 FROM profiles p 
      WHERE p.id = auth.uid() 
      AND (
        (p.role = 'super-admin') OR 
        (p.role = 'manager' AND p.golf_id = golfs.id)
      )
    )
  );

-- Politique incidents : super-admin voit tout, manager voit uniquement les incidents de son golf
DROP POLICY IF EXISTS "Incidents visibility by role" ON incidents;
CREATE POLICY "Incidents visibility by role" ON incidents
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles p 
      WHERE p.id = auth.uid() 
      AND (
        (p.role = 'super-admin') OR 
        (p.role = 'manager' AND p.golf_id = incidents.golf_id)
      )
    )
  );

-- Politique clubs : super-admin voit tout, manager voit uniquement les clubs de son golf
DROP POLICY IF EXISTS "Clubs visibility by role" ON clubs;
CREATE POLICY "Clubs visibility by role" ON clubs
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM profiles p 
      WHERE p.id = auth.uid() 
      AND (
        (p.role = 'super-admin') OR 
        (p.role = 'manager' AND p.golf_id = clubs.golf_id)
      )
    )
  );

-- Politique INSERT/UPDATE pour golfs : seul le super-admin peut créer/modifier
-- (géré côté application avec service_role ou via policies)
DROP POLICY IF EXISTS "Super-admin can manage golfs" ON golfs;
CREATE POLICY "Super-admin can manage golfs" ON golfs
  FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'super-admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'super-admin'));

-- Politique profiles : super-admin peut tout gérer (INSERT pour créer les managers)
DROP POLICY IF EXISTS "Super-admin can manage profiles" ON profiles;
CREATE POLICY "Super-admin can manage profiles" ON profiles
  FOR ALL
  USING (EXISTS (SELECT 1 FROM profiles p2 WHERE p2.id = auth.uid() AND p2.role = 'super-admin'))
  WITH CHECK (EXISTS (SELECT 1 FROM profiles p2 WHERE p2.id = auth.uid() AND p2.role = 'super-admin'));

-- 7. Trigger pour mettre à jour updated_at sur profiles
CREATE OR REPLACE FUNCTION update_profiles_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS update_profiles_updated_at ON profiles;
CREATE TRIGGER update_profiles_updated_at BEFORE UPDATE ON profiles
  FOR EACH ROW EXECUTE FUNCTION update_profiles_updated_at();

-- 8. RLS pour courses (lié aux clubs)
ALTER TABLE courses ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS "Courses visibility by club golf" ON courses;
CREATE POLICY "Courses visibility by club golf" ON courses
  FOR ALL USING (
    EXISTS (
      SELECT 1 FROM clubs c, profiles p 
      WHERE c.id = courses.club_id AND p.id = auth.uid()
      AND ((p.role = 'super-admin') OR (p.role = 'manager' AND p.golf_id = c.golf_id))
    )
  );

-- 9. Trigger : remplir golf_id automatiquement depuis club_id si non fourni
CREATE OR REPLACE FUNCTION set_incident_golf_id_from_club()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.golf_id IS NULL AND NEW.club_id IS NOT NULL THEN
    SELECT golf_id INTO NEW.golf_id FROM clubs WHERE id = NEW.club_id LIMIT 1;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_set_incident_golf_id ON incidents;
CREATE TRIGGER trigger_set_incident_golf_id
  BEFORE INSERT ON incidents
  FOR EACH ROW EXECUTE FUNCTION set_incident_golf_id_from_club();

-- 10. Fonctions helper (schéma public)
CREATE OR REPLACE FUNCTION public.get_user_golf_id()
RETURNS UUID AS $$
  SELECT golf_id FROM profiles WHERE id = auth.uid() AND role = 'manager' LIMIT 1;
$$ LANGUAGE sql SECURITY DEFINER STABLE;

CREATE OR REPLACE FUNCTION public.is_super_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (SELECT 1 FROM profiles WHERE id = auth.uid() AND role = 'super-admin');
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- IMPORTANT : Après exécution, créez manuellement le profil super-admin pour votre compte :
-- INSERT INTO profiles (id, email, role) 
-- VALUES ('VOTRE_USER_ID_SUPABASE', 'votre@email.com', 'super-admin');
-- Pour récupérer votre user_id : SELECT id FROM auth.users WHERE email = 'votre@email.com';
