-- Migration: Table incident_assignees pour multi-assignation
-- Date: 2024

-- =====================================================
-- 1. CRÉATION DE LA TABLE incident_assignees
-- =====================================================

CREATE TABLE IF NOT EXISTS incident_assignees (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  staff_id UUID NOT NULL REFERENCES staff(id) ON DELETE CASCADE,
  assigned_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  assigned_by UUID REFERENCES staff(id) ON DELETE SET NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(incident_id, staff_id)
);

-- Index pour les requêtes fréquentes
CREATE INDEX IF NOT EXISTS idx_incident_assignees_incident_id ON incident_assignees(incident_id);
CREATE INDEX IF NOT EXISTS idx_incident_assignees_staff_id ON incident_assignees(staff_id);
CREATE INDEX IF NOT EXISTS idx_incident_assignees_assigned_at ON incident_assignees(assigned_at DESC);

-- =====================================================
-- 2. MIGRATION DES DONNÉES EXISTANTES
-- =====================================================

-- Migrer les assigned_to existants vers incident_assignees
INSERT INTO incident_assignees (incident_id, staff_id, assigned_at)
SELECT id, assigned_to, created_at
FROM incidents
WHERE assigned_to IS NOT NULL
ON CONFLICT (incident_id, staff_id) DO NOTHING;

-- =====================================================
-- 3. CRÉER UNE VUE POUR FACILITER LES REQUÊTES
-- =====================================================

-- Vue pour obtenir les assignés d'un incident avec leurs informations staff
CREATE OR REPLACE VIEW incident_assignees_view AS
SELECT 
  ia.id,
  ia.incident_id,
  ia.staff_id,
  ia.assigned_at,
  ia.assigned_by,
  s.first_name,
  s.last_name,
  s.pole,
  s.role_type,
  s.role
FROM incident_assignees ia
LEFT JOIN staff s ON ia.staff_id = s.id
WHERE s.is_active = true;

-- =====================================================
-- 4. FONCTION POUR ASSIGNER UN STAFF À UN INCIDENT
-- =====================================================

CREATE OR REPLACE FUNCTION assign_staff_to_incident(
  p_incident_id UUID,
  p_staff_id UUID,
  p_assigned_by UUID DEFAULT NULL
)
RETURNS UUID AS $$
DECLARE
  v_assignment_id UUID;
BEGIN
  INSERT INTO incident_assignees (incident_id, staff_id, assigned_by)
  VALUES (p_incident_id, p_staff_id, p_assigned_by)
  ON CONFLICT (incident_id, staff_id) DO UPDATE
  SET assigned_at = NOW()
  RETURNING id INTO v_assignment_id;
  
  -- Mettre à jour assigned_to pour compatibilité (premier assigné)
  UPDATE incidents
  SET assigned_to = p_staff_id
  WHERE id = p_incident_id AND assigned_to IS NULL;
  
  -- Mettre à jour le statut si c'est une nouvelle assignation
  UPDATE incidents
  SET status = 'IN_PROGRESS'
  WHERE id = p_incident_id AND status = 'OPEN';
  
  RETURN v_assignment_id;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 5. FONCTION POUR RETIRER UN STAFF D'UN INCIDENT
-- =====================================================

CREATE OR REPLACE FUNCTION unassign_staff_from_incident(
  p_incident_id UUID,
  p_staff_id UUID
)
RETURNS BOOLEAN AS $$
DECLARE
  v_remaining_count INTEGER;
BEGIN
  DELETE FROM incident_assignees
  WHERE incident_id = p_incident_id AND staff_id = p_staff_id;
  
  -- Compter les assignés restants
  SELECT COUNT(*) INTO v_remaining_count
  FROM incident_assignees
  WHERE incident_id = p_incident_id;
  
  -- Si plus personne n'est assigné, remettre assigned_to à NULL
  IF v_remaining_count = 0 THEN
    UPDATE incidents
    SET assigned_to = NULL
    WHERE id = p_incident_id;
  ELSE
    -- Sinon, mettre assigned_to au premier assigné restant
    UPDATE incidents
    SET assigned_to = (
      SELECT staff_id 
      FROM incident_assignees 
      WHERE incident_id = p_incident_id 
      ORDER BY assigned_at ASC 
      LIMIT 1
    )
    WHERE id = p_incident_id;
  END IF;
  
  RETURN TRUE;
END;
$$ LANGUAGE plpgsql;

-- =====================================================
-- 6. POLITIQUE RLS (Row Level Security) - Optionnel
-- =====================================================

-- Activer RLS sur la table
ALTER TABLE incident_assignees ENABLE ROW LEVEL SECURITY;

-- Politique pour permettre la lecture à tous (lecture publique pour compatibilité)
CREATE POLICY "Allow public read access to incident assignees"
  ON incident_assignees FOR SELECT
  TO public
  USING (true);

-- Politique pour permettre l'insertion à tous (pour compatibilité avec accès anonyme)
CREATE POLICY "Allow public insert access to incident assignees"
  ON incident_assignees FOR INSERT
  TO public
  WITH CHECK (true);

-- Politique pour permettre la suppression à tous (pour compatibilité avec accès anonyme)
CREATE POLICY "Allow public delete access to incident assignees"
  ON incident_assignees FOR DELETE
  TO public
  USING (true);
