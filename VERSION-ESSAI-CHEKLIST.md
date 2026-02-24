# GreenLog – Checklist version d'essai (1 mois)

## Objectif
Assurer une expérience fluide, sans zone d’ombre, et une logique UX claire pour tous les parcours utilisateur.

---

## 1. INCIDENTS – Parcours complet et traçabilité

### 1.1 Où vont les incidents archivés ?
**Problème :** Après "Archiver", les incidents passent en `ARCHIVED`. La page Historique affiche **uniquement** `RESOLVED`. Les incidents archivés ne sont visibles nulle part.

**À faire :**
- [ ] **Historique** : inclure `RESOLVED` + `ARCHIVED`, avec filtre par statut (Résolu / Archivé / Tous)
- [ ] Ou créer un onglet/filtre "Archives" distinct pour les incidents archivés

### 1.2 Flux Résolu → Archivé
**À clarifier :**
- [ ] Définir si "Archiver" = étape finale après "Traité", ou si on peut archiver directement
- [ ] Option : "Traiter" met en RESOLVED, "Archiver" met en ARCHIVED (les deux apparaissent dans Historique)

### 1.3 Export incluant les archivés
**Problème :** L’export PDF/Excel/CSV n’inclut pas `ARCHIVED`. Les incidents archivés sont exclus des rapports.

**À faire :**
- [ ] Ajouter une option "Inclure les archivés" dans le modal d’export
- [ ] Filtrer par statut : Ouvert, Résolu, Archivé (cases à cocher)

---

## 2. BOUTON EXPORTER – Visibilité et cohérence

**Problème :** La page principale manager (`/`) n’utilise pas `onExportClick`. Le bouton Exporter n’apparaît que sur l’ancien dashboard (`/dashboard`).

**À faire :**
- [x] Passer `onExportClick` à `PremiumSidebar` sur la page principale (`app/page.tsx`) pour les managers
- [ ] Récupérer les `courses` nécessaires à l’export (via API ou userContext)
- [ ] S’assurer que l’export fonctionne pour le club du manager connecté

---

## 3. REPORT / QR CODE – Catégories dynamiques

**Problème :** `legacyCategories` est codé en dur : `["Arrosage", "Tonte", "Bunker", "Signaletique", "Autre"]`. Les catégories configurées dans le club ne sont pas utilisées.

**À faire :**
- [x] Charger les catégories depuis la base (via `location` → `subcategory` → `category` du club)
- [ ] Utiliser `ensureLegacyCategory` uniquement en fallback si aucune catégorie trouvée
- [ ] Garantir que le formulaire QR utilise les catégories réelles du club

---

## 4. PARAMÈTRES – Accès et contenu

### 4.1 Lien Paramètres
- [ ] Le lien "Paramètres" dans la sidebar pointe vers `/admin/settings`. Les managers y ont accès (middleware OK).
- [ ] Vérifier que le super-admin a aussi un lien Paramètres cohérent (dashboard admin ou profil)

### 4.2 Contenu des Paramètres
**Actuellement :** Logo, couleurs, nom du golf, adresse, WhatsApp, API key.

**À vérifier pour la version d’essai :**
- [ ] `whatsapp_phone_number_id` : existe-t-il un champ dans les paramètres du club pour le lier au golf ? (pour le webhook WhatsApp)
- [ ] Message d’aide si le club n’a pas de logo : "Téléchargez le logo de votre golf"
- [ ] Validation des champs (email, numéro WhatsApp au format international)

---

## 5. NAVIGATION – Cohérence et liens morts

### 5.1 Liens dans la sidebar
- [ ] **Accueil** : `/` (OK pour managers)
- [ ] **Historique** : existe-t-il un lien vers `/history` ? Si non, l’ajouter pour consulter les incidents résolus/archivés
- [ ] **Configuration** : `/admin/configuration` pour les managers (OK)
- [ ] **Paramètres** : `/admin/settings` (OK)

### 5.2 Liens manquants
- [ ] Lien explicite "Historique" ou "Archives" dans la sidebar des managers
- [ ] Lien "Exporter" visible et fonctionnel

---

## 6. MAGIC LINKS – Robustesse

- [ ] Vérifier que le token est bien long (1 an, pas d’expiration prématurée)
- [x] Page `/incident/[token]` : message clair si token invalide ou expiré
- [ ] Suivi des vues (`magic_link_views`) : ne pas bloquer l’accès en cas d’erreur d’insertion

---

## 7. WHATSAPP – Cohérence UX

- [ ] Confirmation à l’expéditeur après signalement : message clair avec nom du golf
- [ ] Notification aux employés du pôle : contenu lisible, lien magique valide
- [ ] Gestion des erreurs : "Numéro non autorisé" → message explicite côté Meta (liste des destinataires test)

---

## 8. DASHBOARD MANAGER – Données vides

- [ ] **Nouveau golf / nouveau club** : pas de staff, pôles, catégories, lieux. Afficher des messages d’aide :
  - "Aucun incident" → "Configurez vos pôles et catégories dans Configuration"
  - "Aucun staff" → "Ajoutez des membres dans Configuration > Équipe"
- [ ] Bouton "Aller à la configuration" pour guider le manager

---

## 9. DASHBOARD SUPER-ADMIN

- [ ] Statistiques globales : nombre de golfs, managers, incidents ouverts
- [ ] Accès rapide à chaque golf : "Voir le dashboard" → `/?
golf_id=xxx`
- [ ] Gestion des managers : création, édition, réinitialisation mot de passe (si pertinent)

---

## 10. ERREURS ET MESSAGES UTILISATEUR

- [ ] Toutes les erreurs API : message utilisateur compréhensible (pas de "500" brut)
- [ ] Chargement : skeletons ou spinners cohérents
- [ ] Formulaires : validation côté client (email, champs requis)
- [ ] Toasts : feedback après chaque action (création, mise à jour, archivage, export)

---

## 11. ZONES D’OMBRE À ÉLIMINER

| Élément              | Problème potentiel                    | Solution                                      |
|----------------------|----------------------------------------|-----------------------------------------------|
| Incidents archivés   | Invisibles après archivage            | Les inclure dans Historique avec filtre       |
| Export               | Pas de bouton pour les managers       | Afficher Exporter sur la page principale      |
| Export archivés      | Archivés exclus des exports           | Option "Inclure archivés" dans le modal       |
| Catégories QR        | Codées en dur                         | Charger depuis la BDD par club                |
| Nouveau golf         | Données vides, pas de guide           | Messages d’aide + lien vers Configuration     |
| Magic link invalide  | Erreur peu claire                     | Page dédiée "Lien expiré ou invalide"         |
| Paramètres WhatsApp  | whatsapp_phone_number_id du golf ?    | Champ dans Admin Golfs (édition)              |

---

## 12. PRIORITÉS POUR LA VERSION D’ESSAI

### P0 (Bloquant)
1. Incidents archivés visibles quelque part (Historique avec filtre)
2. Bouton Exporter visible et fonctionnel pour les managers
3. Export incluant les archivés (option)

### P1 (Important)
4. Catégories dynamiques pour le report QR
5. Messages d’aide pour golf vide (première config)
6. Validation et messages d’erreur clairs

### P2 (Confort)
7. Lien "Historique" explicite dans la sidebar
8. Page magic link invalide dédiée
9. Aide sur le `whatsapp_phone_number_id` dans les paramètres

---

## 13. TESTS À EFFECTUER AVANT LANCEMENT

- [ ] Créer un golf, un manager, se connecter en manager → tout est vide, pas de données du premier golf
- [ ] Archiver un incident → le retrouver dans Historique (après correction)
- [ ] Exporter en PDF/Excel avec Ouvert + Résolu + Archivé
- [ ] Scanner un QR code → signalement avec catégories du club
- [ ] Magic link staff → assignation, changement de statut, note
- [ ] Paramètres : modification du nom, logo, couleur → vérifier la mise à jour
