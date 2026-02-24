-- =============================================================================
-- Fix: infinite recursion dans les policies RLS sur profiles
-- Les policies qui font EXISTS (SELECT FROM profiles) sur la table profiles
-- provoquent une récursion infinie. On utilise is_super_admin() (SECURITY DEFINER)
-- qui contourne RLS.
-- =============================================================================

-- Supprimer la policy problématique
DROP POLICY IF EXISTS "Super-admin can manage profiles" ON profiles;

-- Recréer en utilisant la fonction is_super_admin() (pas de récursion)
CREATE POLICY "Super-admin can manage profiles" ON profiles
  FOR ALL
  USING (public.is_super_admin())
  WITH CHECK (public.is_super_admin());
