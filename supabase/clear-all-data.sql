-- =====================================================
-- Script pour vider toutes les données de la base
-- ATTENTION : Ce script supprime TOUTES les données !
-- =====================================================

-- Désactiver temporairement les contraintes de clés étrangères pour faciliter la suppression
SET session_replication_role = 'replica';

-- Supprimer toutes les données dans l'ordre inverse des dépendances
-- (en commençant par les tables qui ont des références vers d'autres tables)

-- 1. Tables avec références (à supprimer en premier)
DELETE FROM incident_assignees;
DELETE FROM chat_sessions;
DELETE FROM incidents;
DELETE FROM locations;
DELETE FROM subcategories;
DELETE FROM categories;
DELETE FROM staff;
DELETE FROM courses;
DELETE FROM departments;
DELETE FROM poles;

-- 2. Tables de base (sans références vers d'autres tables)
DELETE FROM clubs;

-- Réactiver les contraintes
SET session_replication_role = 'origin';

-- Réinitialiser les séquences si nécessaire (pour les colonnes auto-incrémentées)
-- Note: Les UUID ne nécessitent pas de réinitialisation

-- Vérification : Afficher le nombre de lignes restantes (devrait être 0 pour chaque table)
SELECT 
  'clubs' as table_name, COUNT(*) as remaining_rows FROM clubs
UNION ALL
SELECT 'courses', COUNT(*) FROM courses
UNION ALL
SELECT 'poles', COUNT(*) FROM poles
UNION ALL
SELECT 'departments', COUNT(*) FROM departments
UNION ALL
SELECT 'categories', COUNT(*) FROM categories
UNION ALL
SELECT 'subcategories', COUNT(*) FROM subcategories
UNION ALL
SELECT 'locations', COUNT(*) FROM locations
UNION ALL
SELECT 'staff', COUNT(*) FROM staff
UNION ALL
SELECT 'incidents', COUNT(*) FROM incidents
UNION ALL
SELECT 'incident_assignees', COUNT(*) FROM incident_assignees
UNION ALL
SELECT 'chat_sessions', COUNT(*) FROM chat_sessions;
