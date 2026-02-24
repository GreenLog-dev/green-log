-- Fix: Impossible de créer une catégorie pour un pôle au nom long (ex: Bâtiments et Hospitality)
-- La colonne categories.pole était VARCHAR(50), trop court pour certains libellés de pôles.
-- La vue incident_assignees_view dépend de staff.pole → on la drop, on alter, on recrée.

-- 1. Supprimer la vue qui dépend de staff.pole
DROP VIEW IF EXISTS incident_assignees_view;

-- 2. Élargir categories.pole à VARCHAR(100)
ALTER TABLE categories ALTER COLUMN pole TYPE VARCHAR(100);

-- 3. Élargir staff.pole à VARCHAR(100)
ALTER TABLE staff ALTER COLUMN pole TYPE VARCHAR(100);

-- 4. Recréer la vue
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
