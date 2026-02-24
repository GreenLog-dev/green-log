-- Ajouter whatsapp_phone_number_id aux golfs pour le webhook Meta
-- Permet d'associer un golf à un numéro WhatsApp Business (phone_number_id de l'API Meta)
ALTER TABLE golfs ADD COLUMN IF NOT EXISTS whatsapp_phone_number_id TEXT;
CREATE INDEX IF NOT EXISTS idx_golfs_whatsapp_phone_number_id ON golfs(whatsapp_phone_number_id);
