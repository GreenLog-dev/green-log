-- Fix: Remettre onboarding_completed à false pour les clubs en cours d'onboarding
-- (pôles ajoutés mais pas encore de catégories ni staff)
-- À exécuter dans Supabase SQL Editor si la redirection vers /onboarding ne fonctionne pas

UPDATE clubs SET onboarding_completed = false
WHERE id IN (
  SELECT c.id FROM clubs c
  WHERE EXISTS (SELECT 1 FROM poles p WHERE p.club_id = c.id AND p.is_active = true)
  AND NOT EXISTS (SELECT 1 FROM categories cat WHERE cat.club_id = c.id AND cat.is_active = true)
  AND NOT EXISTS (SELECT 1 FROM staff s WHERE s.club_id = c.id AND s.is_active = true)
);
