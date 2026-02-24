-- Assouplir la table incidents pour tous les pôles (Hospitality, Technique, etc.)
-- 1) Colonnes parcours optionnelles
ALTER TABLE incidents
  ALTER COLUMN hole_number DROP NOT NULL,
  ALTER COLUMN course_id DROP NOT NULL;

-- 2) Vérifier/adapter la contrainte hole_number pour accepter NULL
ALTER TABLE incidents
  DROP CONSTRAINT IF EXISTS incidents_hole_number_check;
ALTER TABLE incidents
  ADD CONSTRAINT incidents_hole_number_check CHECK (hole_number IS NULL OR hole_number >= 1);

-- 3) Adapter la contrainte loop pour accepter NULL
ALTER TABLE incidents
  DROP CONSTRAINT IF EXISTS incidents_loop_check;
ALTER TABLE incidents
  ADD CONSTRAINT incidents_loop_check CHECK (loop IS NULL OR loop IN ('Aller', 'Retour'));

-- 4) Supprimer le check statique sur category (legacy)
ALTER TABLE incidents
  DROP CONSTRAINT IF EXISTS incidents_category_check;

-- 5) Supprimer les checks statiques sur pole et status (valeurs pilotées par l'admin)
ALTER TABLE incidents
  DROP CONSTRAINT IF EXISTS incidents_pole_check;
ALTER TABLE incidents
  DROP CONSTRAINT IF EXISTS incidents_status_check;

-- 6) Vérifier la contrainte ticket_code (pas de changement, on garde le trigger)
-- Aucun changement : le trigger set_ticket_code reste actif.
