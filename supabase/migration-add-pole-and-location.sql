-- Migration: Ajouter les champs 'pole' et 'location' pour Facility Management Global
-- Cette migration transforme GreenLog en plateforme de gestion globale du domaine

-- 1. Ajouter la colonne 'pole' à la table incidents
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'pole'
  ) THEN
    -- Ajouter la colonne comme nullable d'abord
    ALTER TABLE incidents ADD COLUMN pole VARCHAR(100);
    
    -- Migrer les incidents existants vers le pôle SPORTIF
    UPDATE incidents 
    SET pole = 'SPORTIF'
    WHERE pole IS NULL;
    
    -- Laisser la colonne nullable pour accepter les valeurs dynamiques administrées
  END IF;
END $$;

-- 2. Ajouter la colonne 'location' à la table incidents
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'incidents' AND column_name = 'location'
  ) THEN
    -- Ajouter la colonne comme nullable (car elle dépend du pôle)
    ALTER TABLE incidents ADD COLUMN location VARCHAR(100);
    
    -- Pour les incidents SPORTIF existants, utiliser le format "Trou X"
    UPDATE incidents 
    SET location = 'Trou ' || hole_number::TEXT
    WHERE pole = 'SPORTIF' AND location IS NULL;
  END IF;
END $$;

-- 3. Créer les index pour améliorer les performances
CREATE INDEX IF NOT EXISTS idx_incidents_pole ON incidents(pole);
CREATE INDEX IF NOT EXISTS idx_incidents_location ON incidents(location);

-- 4. Commentaires pour documentation
COMMENT ON COLUMN incidents.pole IS 'Pôle du domaine concerné (valeur dynamique pilotée par l’administration)';
COMMENT ON COLUMN incidents.location IS 'Emplacement précis selon le pôle (ex: Trou 4, SPA, Vestiaires, Restaurant, etc.)';
