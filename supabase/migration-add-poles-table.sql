-- Migration: Ajout de la table poles pour architecture Data-Driven
-- Les pôles sont maintenant stockés en base de données plutôt qu'en dur dans le code

-- =====================================================
-- 1. CRÉATION DE LA TABLE POLES
-- =====================================================
CREATE TABLE IF NOT EXISTS poles (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  label VARCHAR(100) NOT NULL, -- Libellé d'affichage
  icon VARCHAR(50), -- Nom de l'icône Lucide React
  description TEXT,
  display_order INTEGER DEFAULT 0,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(club_id, name)
);

-- =====================================================
-- 2. MISE À JOUR DE LA TABLE CATEGORIES
-- =====================================================
-- Remplacer la colonne pole (VARCHAR) par pole_id (UUID)
DO $$ 
BEGIN
  -- Ajouter la colonne pole_id si elle n'existe pas
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'categories' AND column_name = 'pole_id'
  ) THEN
    ALTER TABLE categories ADD COLUMN pole_id UUID REFERENCES poles(id) ON DELETE SET NULL;
  END IF;

  -- Supprimer l'ancienne contrainte si elle existe
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'categories_pole_check' AND table_name = 'categories'
  ) THEN
    ALTER TABLE categories DROP CONSTRAINT categories_pole_check;
  END IF;
END $$;

-- =====================================================
-- 3. MISE À JOUR DE LA TABLE STAFF
-- =====================================================
-- Remplacer la colonne pole (VARCHAR) par pole_id (UUID)
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff' AND column_name = 'pole_id'
  ) THEN
    ALTER TABLE staff ADD COLUMN pole_id UUID REFERENCES poles(id) ON DELETE SET NULL;
  END IF;

  -- Supprimer l'ancienne contrainte si elle existe
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'staff_pole_check' AND table_name = 'staff'
  ) THEN
    ALTER TABLE staff DROP CONSTRAINT staff_pole_check;
  END IF;
END $$;

-- Ajouter colonne role_type pour Admin/Manager/Staff
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'staff' AND column_name = 'role_type'
  ) THEN
    ALTER TABLE staff ADD COLUMN role_type VARCHAR(20) CHECK (role_type IN ('Admin', 'Manager', 'Staff'));
  END IF;
END $$;

-- =====================================================
-- 4. INDEXES pour performance
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_poles_club_id ON poles(club_id);
CREATE INDEX IF NOT EXISTS idx_poles_is_active ON poles(is_active);
CREATE INDEX IF NOT EXISTS idx_categories_pole_id ON categories(pole_id);
CREATE INDEX IF NOT EXISTS idx_staff_pole_id ON staff(pole_id);
CREATE INDEX IF NOT EXISTS idx_staff_role_type ON staff(role_type);

-- =====================================================
-- 5. TRIGGER pour updated_at
-- =====================================================
DROP TRIGGER IF EXISTS update_poles_updated_at ON poles;
CREATE TRIGGER update_poles_updated_at BEFORE UPDATE ON poles
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- 6. DONNÉES PAR DÉFAUT (migration des pôles existants)
-- =====================================================
DO $$
DECLARE
  default_club_id UUID := '00000000-0000-0000-0000-000000000001'::uuid;
  pole_sportif_id UUID;
  pole_hospitality_id UUID;
  pole_technique_id UUID;
  pole_infrastructure_id UUID;
BEGIN
  -- Créer les pôles par défaut
  INSERT INTO poles (club_id, name, label, icon, description, display_order) VALUES
    (default_club_id, 'SPORTIF', 'Exploitation Terrain', 'Flag', 'Pôle Sportif - Gestion des terrains et parcours', 1),
    (default_club_id, 'HOSPITALITY', 'Bâtiments & Hospitality', 'Building2', 'Pôle Hospitality - Gestion des bâtiments et services', 2),
    (default_club_id, 'TECHNIQUE', 'Technique', 'Wrench', 'Pôle Technique - Maintenance et équipements techniques', 3),
    (default_club_id, 'INFRASTRUCTURE', 'Infrastructures & Accès', 'Wrench', 'Pôle Infrastructure - Gestion des infrastructures et accès', 4)
  ON CONFLICT (club_id, name) DO NOTHING;

  -- Récupérer les IDs des pôles créés
  SELECT id INTO pole_sportif_id FROM poles WHERE club_id = default_club_id AND name = 'SPORTIF';
  SELECT id INTO pole_hospitality_id FROM poles WHERE club_id = default_club_id AND name = 'HOSPITALITY';
  SELECT id INTO pole_technique_id FROM poles WHERE club_id = default_club_id AND name = 'TECHNIQUE';
  SELECT id INTO pole_infrastructure_id FROM poles WHERE club_id = default_club_id AND name = 'INFRASTRUCTURE';

  -- Migrer les catégories existantes vers pole_id
  UPDATE categories 
  SET pole_id = pole_sportif_id 
  WHERE club_id = default_club_id AND pole = 'SPORTIF' AND pole_id IS NULL;

  UPDATE categories 
  SET pole_id = pole_hospitality_id 
  WHERE club_id = default_club_id AND pole = 'HOSPITALITY' AND pole_id IS NULL;

  UPDATE categories 
  SET pole_id = pole_technique_id 
  WHERE club_id = default_club_id AND pole = 'TECHNIQUE' AND pole_id IS NULL;

  UPDATE categories 
  SET pole_id = pole_infrastructure_id 
  WHERE club_id = default_club_id AND pole = 'INFRASTRUCTURE' AND pole_id IS NULL;

  -- Migrer le staff existant vers pole_id
  UPDATE staff 
  SET pole_id = pole_sportif_id 
  WHERE club_id = default_club_id AND (pole = 'SPORTIF' OR pole = 'ALL') AND pole_id IS NULL;

  UPDATE staff 
  SET pole_id = pole_hospitality_id 
  WHERE club_id = default_club_id AND pole = 'HOSPITALITY' AND pole_id IS NULL;

  UPDATE staff 
  SET pole_id = pole_technique_id 
  WHERE club_id = default_club_id AND pole = 'TECHNIQUE' AND pole_id IS NULL;

  UPDATE staff 
  SET pole_id = pole_infrastructure_id 
  WHERE club_id = default_club_id AND pole = 'INFRASTRUCTURE' AND pole_id IS NULL;
END $$;

-- =====================================================
-- 7. COMMENTAIRES pour documentation
-- =====================================================
COMMENT ON TABLE poles IS 'Pôles de l''organisation (Sportif, Hospitality, Technique, Infrastructure) - Architecture Data-Driven';
COMMENT ON COLUMN poles.icon IS 'Nom de l''icône Lucide React (ex: Flag, Building2, Wrench)';
COMMENT ON COLUMN poles.display_order IS 'Ordre d''affichage dans la sidebar';
COMMENT ON COLUMN staff.role_type IS 'Type de rôle: Admin, Manager ou Staff';
