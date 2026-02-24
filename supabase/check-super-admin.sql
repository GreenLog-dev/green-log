-- Vérifier si votre compte a le rôle super-admin
-- Remplacez l'email par le vôtre

-- 1. Voir votre user_id et email
SELECT id, email FROM auth.users WHERE email = 'contact@greenlog-app.fr';

-- 2. Voir votre profil actuel
SELECT p.*, u.email 
FROM profiles p 
JOIN auth.users u ON u.id = p.id 
WHERE u.email = 'contact@greenlog-app.fr';

-- 3. Si pas de profil ou rôle incorrect, exécuter :
-- INSERT INTO profiles (id, email, role)
-- SELECT id, email, 'super-admin'
-- FROM auth.users
-- WHERE email = 'contact@greenlog-app.fr'
-- ON CONFLICT (id) DO UPDATE SET role = 'super-admin', email = EXCLUDED.email;
