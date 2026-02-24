-- Script de correction RLS pour incident_assignees
-- Exécutez ce script si vous avez des erreurs de politique RLS

-- Supprimer les anciennes politiques
DROP POLICY IF EXISTS "Allow authenticated users to view incident assignees" ON incident_assignees;
DROP POLICY IF EXISTS "Allow authenticated users to create incident assignees" ON incident_assignees;
DROP POLICY IF EXISTS "Allow authenticated users to delete incident assignees" ON incident_assignees;

-- Créer de nouvelles politiques publiques (pour accès anonyme)
CREATE POLICY "Allow public read access to incident assignees"
  ON incident_assignees FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow public insert access to incident assignees"
  ON incident_assignees FOR INSERT
  TO public
  WITH CHECK (true);

CREATE POLICY "Allow public delete access to incident assignees"
  ON incident_assignees FOR DELETE
  TO public
  USING (true);
