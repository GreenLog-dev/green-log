-- =============================================================================
-- Audit logs + is_active sur golfs et profiles (désactivation manuelle)
-- =============================================================================

-- 1. Colonne is_active sur golfs (désactivation manuelle par super-admin)
ALTER TABLE golfs ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS idx_golfs_is_active ON golfs(is_active);

-- 2. Colonne is_active sur profiles (suspendre un utilisateur)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT true;
CREATE INDEX IF NOT EXISTS idx_profiles_is_active ON profiles(is_active);

-- 3. Table audit_logs (journal des actions pour super-admin)
CREATE TABLE IF NOT EXISTS audit_logs (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  golf_id UUID REFERENCES golfs(id) ON DELETE SET NULL,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  type VARCHAR(80) NOT NULL,
  details JSONB
);

CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_audit_logs_golf_id ON audit_logs(golf_id);
CREATE INDEX IF NOT EXISTS idx_audit_logs_type ON audit_logs(type);

-- RLS : seul le super-admin peut lire les audit_logs (via service role en pratique)
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Super-admin can read audit_logs" ON audit_logs;
CREATE POLICY "Super-admin can read audit_logs" ON audit_logs
  FOR SELECT
  USING (
    EXISTS (SELECT 1 FROM profiles p WHERE p.id = auth.uid() AND p.role = 'super-admin')
  );

-- INSERT réservé au service role / backend (pas de policy INSERT pour auth.uid(), on utilisera createAdminClient)
DROP POLICY IF EXISTS "Service role can insert audit_logs" ON audit_logs;
-- Pas de policy INSERT pour les users normaux : l'insert se fera côté serveur avec createAdminClient
