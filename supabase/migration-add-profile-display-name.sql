-- Ajouter display_name aux profiles (nom affiché dans la sidebar)
ALTER TABLE profiles ADD COLUMN IF NOT EXISTS display_name VARCHAR(255);
