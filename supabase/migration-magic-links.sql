-- Table magic_links : accès direct aux incidents via token unique
-- Permet aux employés d'accéder et gérer un incident sans connexion

CREATE TABLE IF NOT EXISTS magic_links (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  token VARCHAR(64) NOT NULL UNIQUE,
  incident_id UUID NOT NULL REFERENCES incidents(id) ON DELETE CASCADE,
  staff_id UUID REFERENCES staff(id) ON DELETE CASCADE, -- NULL = lien générique, sinon lié à un employé
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  last_accessed_at TIMESTAMP WITH TIME ZONE, -- Tracker quand le lien a été ouvert
  access_count INTEGER DEFAULT 0 -- Nombre de fois que le lien a été ouvert
);

CREATE INDEX IF NOT EXISTS idx_magic_links_token ON magic_links(token);
CREATE INDEX IF NOT EXISTS idx_magic_links_incident_id ON magic_links(incident_id);
CREATE INDEX IF NOT EXISTS idx_magic_links_staff_id ON magic_links(staff_id);

-- Table pour tracker les vues des magic links (qui a vu quand)
CREATE TABLE IF NOT EXISTS magic_link_views (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  magic_link_id UUID NOT NULL REFERENCES magic_links(id) ON DELETE CASCADE,
  viewed_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  ip_address VARCHAR(45), -- IPv4 ou IPv6
  user_agent TEXT
);

CREATE INDEX IF NOT EXISTS idx_magic_link_views_link_id ON magic_link_views(magic_link_id);

COMMENT ON TABLE magic_links IS 'Liens magiques pour accès direct aux incidents sans authentification';
COMMENT ON COLUMN magic_links.token IS 'Token unique de 64 caractères pour le lien';
COMMENT ON COLUMN magic_links.staff_id IS 'Si défini, le lien est personnel à cet employé';
COMMENT ON COLUMN magic_links.last_accessed_at IS 'Dernière consultation du lien';
