# Configuration Multi-Tenancy GreenLog

## 1. Exécuter la migration SQL

Dans l’éditeur SQL de Supabase, exécutez le fichier :

```
supabase/migration-multi-tenancy-golfs-profiles.sql
```

## 2. Créer votre profil Super-Admin

Après la migration, créez un compte sur l’app (signup) ou utilisez un compte existant, puis dans l’éditeur SQL Supabase :

```sql
-- Remplacez par votre email et récupérez l'id
SELECT id FROM auth.users WHERE email = 'votre@email.com';

-- Insérez le profil super-admin (remplacez USER_ID par le résultat ci-dessus)
INSERT INTO profiles (id, email, role)
VALUES ('USER_ID', 'votre@email.com', 'super-admin');
```

## 3. Variables d'environnement

Assurez-vous que `.env.local` contient :

- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (pour créer les managers via l’admin)

## 4. Flux utilisateur

- **Super-Admin** : Connexion → `/admin` (liste des golfs, création de golf, création de managers)
- **Manager** : Connexion → `/dashboard` (incidents du golf assigné uniquement)
