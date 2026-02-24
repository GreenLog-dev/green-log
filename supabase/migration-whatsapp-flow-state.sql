-- Table pour gérer l'état du flux conversationnel WhatsApp (signalement guidé)
-- Permet de stocker : étape en cours, catégorie/lieu sélectionnés, description, photo

CREATE TABLE IF NOT EXISTS whatsapp_flow_state (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  sender_id TEXT NOT NULL,
  phone_number_id TEXT NOT NULL,
  golf_id UUID NOT NULL REFERENCES golfs(id) ON DELETE CASCADE,
  club_id UUID NOT NULL REFERENCES clubs(id) ON DELETE CASCADE,
  step TEXT NOT NULL DEFAULT 'category',
  category_id UUID REFERENCES categories(id) ON DELETE SET NULL,
  location_id UUID REFERENCES locations(id) ON DELETE SET NULL,
  description TEXT,
  photo_url TEXT,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  UNIQUE(sender_id, phone_number_id)
);

CREATE INDEX IF NOT EXISTS idx_whatsapp_flow_state_sender ON whatsapp_flow_state(sender_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_flow_state_phone ON whatsapp_flow_state(phone_number_id);
CREATE INDEX IF NOT EXISTS idx_whatsapp_flow_state_updated ON whatsapp_flow_state(updated_at);

-- Supprimer les états expirés (> 30 min) peut être fait par un cron ou à la volée
COMMENT ON TABLE whatsapp_flow_state IS 'État du flux de signalement WhatsApp : category → location → details → photo → done';
