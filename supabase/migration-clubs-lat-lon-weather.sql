-- Coordonnées GPS pour l'API météo (Open-Meteo, gratuit)
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS latitude DOUBLE PRECISION;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS longitude DOUBLE PRECISION;
COMMENT ON COLUMN clubs.latitude IS 'Latitude pour API météo (ex: 43.4832 pour Biarritz)';
COMMENT ON COLUMN clubs.longitude IS 'Longitude pour API météo (ex: -1.5586 pour Biarritz)';
