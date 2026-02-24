-- Fix: value too long for type character varying(20)
-- Erreur lorsque l'utilisateur saisit "Vestiaire HOMME" ou "Toilettes Vestiaires Hommes" etc.
-- On élargit name et tag pour accepter des noms de lieux plus longs.

-- 1. locations.name : s'assurer que c'est au moins VARCHAR(255)
ALTER TABLE locations ALTER COLUMN name TYPE VARCHAR(255);

-- 2. locations.tag : supprimer le CHECK restrictif et élargir à VARCHAR(100)
ALTER TABLE locations DROP CONSTRAINT IF EXISTS locations_tag_check;
ALTER TABLE locations ALTER COLUMN tag TYPE VARCHAR(100);

-- 3. locations.code : s'assurer que c'est au moins VARCHAR(100) (pour codes personnalisés longs)
ALTER TABLE locations ALTER COLUMN code TYPE VARCHAR(100);
