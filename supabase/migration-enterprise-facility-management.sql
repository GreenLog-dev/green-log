-- Migration: Transformation en plateforme B2B de Facility Management Enterprise
-- Architecture dynamique : Pôle > Catégorie > Sous-Catégorie > Lieu/Équipement

-- =====================================================
-- 1. DÉPARTEMENTS (Espaces Verts, Maintenance, Ménage, Sécurité)
-- =====================================================
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(club_id, name)
);

-- =====================================================
-- 2. CATÉGORIES (liées à un Pôle)
-- =====================================================
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  pole VARCHAR(50) NOT NULL, -- Valeur dynamique issue de la table poles
  name VARCHAR(100) NOT NULL,
  description TEXT,
  default_priority VARCHAR(10) CHECK (default_priority IN ('Low', 'Medium', 'High', 'Critical')),
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(club_id, pole, name)
);

-- =====================================================
-- 3. SOUS-CATÉGORIES (liées à une Catégorie)
-- =====================================================
CREATE TABLE IF NOT EXISTS subcategories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  category_id UUID NOT NULL REFERENCES categories(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  display_order INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(club_id, category_id, name)
);

-- =====================================================
-- 4. LIEUX/ÉQUIPEMENTS (liés à une Sous-Catégorie)
-- =====================================================
CREATE TABLE IF NOT EXISTS locations (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  subcategory_id UUID NOT NULL REFERENCES subcategories(id) ON DELETE CASCADE,
  name VARCHAR(100) NOT NULL,
  code VARCHAR(50) UNIQUE NOT NULL, -- Identifiant unique pour QR code
  description TEXT,
  tag VARCHAR(20) CHECK (tag IN ('Interieur', 'Exterieur')),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(club_id, code)
);

-- =====================================================
-- 5. STAFF (Membres de l'équipe)
-- =====================================================
CREATE TABLE IF NOT EXISTS staff (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  department_id UUID REFERENCES departments(id) ON DELETE SET NULL,
  first_name VARCHAR(100) NOT NULL,
  last_name VARCHAR(100) NOT NULL,
  email VARCHAR(255),
  phone VARCHAR(20),
  pole VARCHAR(50), -- Valeur dynamique issue de la table poles
  role VARCHAR(100),
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- =====================================================
-- 6. MISE À JOUR DE LA TABLE INCIDENTS
-- =====================================================

-- Ajouter les nouveaux statuts (en remplacement de l'ancien système)
DO $$ 
BEGIN
  -- Supprimer l'ancienne contrainte de statut si elle existe
  IF EXISTS (
    SELECT 1 FROM information_schema.table_constraints 
    WHERE constraint_name = 'incidents_status_check' AND table_name = 'incidents'
  ) THEN
    ALTER TABLE incidents DROP CONSTRAINT incidents_status_check;
  END IF;
END $$;

-- Mettre à jour les statuts existants
UPDATE incidents 
SET status = CASE 
  WHEN status = 'Open' THEN 'OPEN'
  WHEN status = 'In_Progress' THEN 'IN_PROGRESS'
  WHEN status = 'Resolved' THEN 'RESOLVED'
  ELSE 'OPEN'
END;

-- Ajouter les nouvelles colonnes pour l'architecture dynamique
DO $$ 
BEGIN
  -- location_id (référence vers la table locations)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'location_id'
  ) THEN
    ALTER TABLE incidents ADD COLUMN location_id UUID REFERENCES locations(id) ON DELETE SET NULL;
  END IF;

  -- category_id (référence vers la table categories)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'category_id'
  ) THEN
    ALTER TABLE incidents ADD COLUMN category_id UUID REFERENCES categories(id) ON DELETE SET NULL;
  END IF;

  -- subcategory_id (référence vers la table subcategories)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'subcategory_id'
  ) THEN
    ALTER TABLE incidents ADD COLUMN subcategory_id UUID REFERENCES subcategories(id) ON DELETE SET NULL;
  END IF;

  -- assigned_to (référence vers staff)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'assigned_to'
  ) THEN
    ALTER TABLE incidents ADD COLUMN assigned_to UUID REFERENCES staff(id) ON DELETE SET NULL;
  END IF;

  -- estimated_cost (coût estimé en euros)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'estimated_cost'
  ) THEN
    ALTER TABLE incidents ADD COLUMN estimated_cost DECIMAL(10, 2);
  END IF;

  -- time_spent_minutes (temps passé en minutes)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'time_spent_minutes'
  ) THEN
    ALTER TABLE incidents ADD COLUMN time_spent_minutes INTEGER;
  END IF;

  -- ticket_code (code unique pour QR code - généré automatiquement)
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'ticket_code'
  ) THEN
    ALTER TABLE incidents ADD COLUMN ticket_code VARCHAR(20) UNIQUE;
  END IF;
END $$;

-- Générer des codes pour les incidents existants qui n'en ont pas
DO $$
DECLARE
  incident_record RECORD;
  counter INTEGER := 1;
BEGIN
  FOR incident_record IN 
    SELECT id FROM incidents WHERE ticket_code IS NULL ORDER BY created_at
  LOOP
    UPDATE incidents 
    SET ticket_code = 'TKT-' || LPAD(counter::TEXT, 8, '0')
    WHERE id = incident_record.id;
    counter := counter + 1;
  END LOOP;
END $$;

-- Créer une fonction pour générer le ticket_code si NULL
CREATE OR REPLACE FUNCTION generate_ticket_code()
RETURNS TRIGGER AS $$
BEGIN
  IF NEW.ticket_code IS NULL THEN
    NEW.ticket_code := 'TKT-' || UPPER(SUBSTRING(REPLACE(NEW.id::TEXT, '-', ''), 1, 12));
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Créer le trigger pour générer automatiquement le ticket_code
DROP TRIGGER IF EXISTS set_ticket_code ON incidents;
CREATE TRIGGER set_ticket_code
  BEFORE INSERT ON incidents
  FOR EACH ROW
  EXECUTE FUNCTION generate_ticket_code();

-- =====================================================
-- 7. INDEXES pour performance
-- =====================================================
CREATE INDEX IF NOT EXISTS idx_departments_club_id ON departments(club_id);
CREATE INDEX IF NOT EXISTS idx_categories_club_id ON categories(club_id);
CREATE INDEX IF NOT EXISTS idx_categories_pole ON categories(pole);
CREATE INDEX IF NOT EXISTS idx_subcategories_category_id ON subcategories(category_id);
CREATE INDEX IF NOT EXISTS idx_locations_subcategory_id ON locations(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_locations_code ON locations(code);
CREATE INDEX IF NOT EXISTS idx_staff_club_id ON staff(club_id);
CREATE INDEX IF NOT EXISTS idx_staff_department_id ON staff(department_id);
CREATE INDEX IF NOT EXISTS idx_incidents_location_id ON incidents(location_id);
CREATE INDEX IF NOT EXISTS idx_incidents_category_id ON incidents(category_id);
CREATE INDEX IF NOT EXISTS idx_incidents_subcategory_id ON incidents(subcategory_id);
CREATE INDEX IF NOT EXISTS idx_incidents_assigned_to ON incidents(assigned_to);
CREATE INDEX IF NOT EXISTS idx_incidents_ticket_code ON incidents(ticket_code);

-- =====================================================
-- 8. TRIGGERS pour updated_at
-- =====================================================
DROP TRIGGER IF EXISTS update_departments_updated_at ON departments;
CREATE TRIGGER update_departments_updated_at BEFORE UPDATE ON departments
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_categories_updated_at ON categories;
CREATE TRIGGER update_categories_updated_at BEFORE UPDATE ON categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_subcategories_updated_at ON subcategories;
CREATE TRIGGER update_subcategories_updated_at BEFORE UPDATE ON subcategories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_locations_updated_at ON locations;
CREATE TRIGGER update_locations_updated_at BEFORE UPDATE ON locations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

DROP TRIGGER IF EXISTS update_staff_updated_at ON staff;
CREATE TRIGGER update_staff_updated_at BEFORE UPDATE ON staff
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- =====================================================
-- 9. DONNÉES PAR DÉFAUT (exemples pour le club par défaut)
-- =====================================================
DO $$
DECLARE
  default_club_id UUID := '00000000-0000-0000-0000-000000000001'::uuid;
  cat_vestiaires_id UUID;
  subcat_douche_id UUID;
BEGIN
  -- Départements
  INSERT INTO departments (club_id, name, description) VALUES
    (default_club_id, 'Espaces Verts', 'Maintenance des espaces verts et terrains'),
    (default_club_id, 'Maintenance', 'Maintenance technique et réparations'),
    (default_club_id, 'Ménage', 'Nettoyage et entretien des espaces'),
    (default_club_id, 'Sécurité', 'Sécurité et surveillance du domaine')
  ON CONFLICT (club_id, name) DO NOTHING;

  -- Catégories exemple (Hospitality > Vestiaires)
  INSERT INTO categories (club_id, pole, name, description, default_priority) VALUES
    (default_club_id, 'HOSPITALITY', 'Vestiaires', 'Gestion des vestiaires et équipements', 'Medium'),
    (default_club_id, 'HOSPITALITY', 'Restaurant', 'Gestion du restaurant et service', 'High')
  ON CONFLICT (club_id, pole, name) DO NOTHING;

  -- Récupérer l'ID de la catégorie Vestiaires
  SELECT id INTO cat_vestiaires_id
  FROM categories
  WHERE club_id = default_club_id 
    AND pole = 'HOSPITALITY' 
    AND name = 'Vestiaires'
  LIMIT 1;

  -- Sous-catégories exemple (seulement si la catégorie existe)
  IF cat_vestiaires_id IS NOT NULL THEN
    INSERT INTO subcategories (club_id, category_id, name, description) VALUES
      (default_club_id, cat_vestiaires_id, 'Douches', 'Maintenance des douches')
    ON CONFLICT (club_id, category_id, name) DO NOTHING
    RETURNING id INTO subcat_douche_id;

    -- Lieux exemple (seulement si la sous-catégorie existe)
    IF subcat_douche_id IS NOT NULL THEN
      INSERT INTO locations (club_id, subcategory_id, name, code, tag) VALUES
        (default_club_id, subcat_douche_id, 'Douche n°1', 'DOUCHE-001', 'Interieur'),
        (default_club_id, subcat_douche_id, 'Douche n°2', 'DOUCHE-002', 'Interieur'),
        (default_club_id, subcat_douche_id, 'Douche n°3', 'DOUCHE-003', 'Interieur')
      ON CONFLICT (club_id, code) DO NOTHING;
    END IF;
  END IF;
END $$;

-- =====================================================
-- 10. COMMENTAIRES pour documentation
-- =====================================================
COMMENT ON TABLE departments IS 'Départements de l''organisation (Espaces Verts, Maintenance, Ménage, Sécurité)';
COMMENT ON TABLE categories IS 'Catégories d''incidents liées à un pôle';
COMMENT ON TABLE subcategories IS 'Sous-catégories d''incidents liées à une catégorie';
COMMENT ON TABLE locations IS 'Lieux/Équipements gérables avec code unique pour QR codes';
COMMENT ON TABLE staff IS 'Membres du staff assignés aux départements et pôles';
COMMENT ON COLUMN locations.code IS 'Code unique pour génération de QR codes';
COMMENT ON COLUMN incidents.ticket_code IS 'Code unique du ticket pour identification et QR codes';
COMMENT ON COLUMN incidents.estimated_cost IS 'Coût estimé de résolution en euros';
COMMENT ON COLUMN incidents.time_spent_minutes IS 'Temps passé sur le ticket en minutes';
