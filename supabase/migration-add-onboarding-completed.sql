-- Ajouter onboarding_completed à clubs : vrai uniquement quand le manager clique "Terminer la configuration"
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS onboarding_completed BOOLEAN DEFAULT false;

-- Rétrocompatibilité : uniquement les clubs "vraiment" configurés (pôles + catégories ou staff)
UPDATE clubs SET onboarding_completed = true
WHERE id IN (
  SELECT c.id FROM clubs c
  WHERE EXISTS (SELECT 1 FROM poles p WHERE p.club_id = c.id AND p.is_active = true)
  AND (
    EXISTS (SELECT 1 FROM categories cat WHERE cat.club_id = c.id AND cat.is_active = true)
    OR EXISTS (SELECT 1 FROM staff s WHERE s.club_id = c.id AND s.is_active = true)
  )
) AND (onboarding_completed IS NULL OR onboarding_completed = false);

-- Remettre false pour les clubs en cours d'onboarding (pôles seuls, sans catégories ni staff)
UPDATE clubs SET onboarding_completed = false
WHERE id IN (
  SELECT c.id FROM clubs c
  WHERE EXISTS (SELECT 1 FROM poles p WHERE p.club_id = c.id AND p.is_active = true)
  AND NOT EXISTS (SELECT 1 FROM categories cat WHERE cat.club_id = c.id AND cat.is_active = true)
  AND NOT EXISTS (SELECT 1 FROM staff s WHERE s.club_id = c.id AND s.is_active = true)
);
