-- =====================================================
-- Script d'insertion de données de test complètes
-- Pour un golf avec QR codes, incidents, staff, etc.
-- =====================================================

-- Variables pour les UUIDs (plus facile à gérer)
DO $$
DECLARE
  -- Club
  club_id_var UUID := '00000000-0000-0000-0000-000000000001'::uuid;
  
  -- Courses
  course_ocean_id UUID := '22222222-2222-2222-2222-222222222222'::uuid;
  course_foret_id UUID := '33333333-3333-3333-3333-333333333333'::uuid;
  
  -- Pôles
  pole_sportif_id UUID := 'aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  pole_hospitality_id UUID := 'bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid;
  pole_technique_id UUID := 'cccccccc-cccc-cccc-cccc-cccccccccccc'::uuid;
  pole_infrastructure_id UUID := 'dddddddd-dddd-dddd-dddd-dddddddddddd'::uuid;
  
  -- Départements
  dept_espaces_verts_id UUID := '2eeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid;
  dept_maintenance_id UUID := '2fffffff-ffff-ffff-ffff-ffffffffffff'::uuid;
  
  -- Catégories
  cat_gazon_id UUID := '44444444-4444-4444-4444-444444444444'::uuid;
  cat_arrosage_id UUID := '55555555-5555-5555-5555-555555555555'::uuid;
  cat_batiment_id UUID := '66666666-6666-6666-6666-666666666666'::uuid;
  cat_climatisation_id UUID := '77777777-7777-7777-7777-777777777777'::uuid;
  
  -- Sous-catégories
  subcat_gazon_trou_id UUID := '88888888-8888-8888-8888-888888888888'::uuid;
  subcat_gazon_tout_id UUID := '99999999-9999-9999-9999-999999999999'::uuid;
  subcat_arrosage_sprinkler_id UUID := 'aaaaaaab-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  subcat_climatisation_salon_id UUID := 'aaaaaaac-aaaa-aaaa-aaaa-aaaaaaaaaaaa'::uuid;
  
  -- Locations (QR codes)
  loc_trou_1_id UUID := '3bbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'::uuid;
  loc_trou_5_id UUID := '3ccccccc-cccc-cccc-cccc-cccccccccccc'::uuid;
  loc_trou_9_id UUID := '3ddddddd-dddd-dddd-dddd-dddddddddddd'::uuid;
  loc_trou_18_id UUID := '3eeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'::uuid;
  loc_sprinkler_1_id UUID := '3fffffff-ffff-ffff-ffff-ffffffffffff'::uuid;
  loc_salon_club_id UUID := '40000000-0000-0000-0000-000000000001'::uuid;
  
  -- Staff
  staff_jean_id UUID := '10000000-0000-0000-0000-000000000001'::uuid;
  staff_marie_id UUID := '10000000-0000-0000-0000-000000000002'::uuid;
  staff_pierre_id UUID := '10000000-0000-0000-0000-000000000003'::uuid;
  staff_sophie_id UUID := '10000000-0000-0000-0000-000000000004'::uuid;
  staff_admin_id UUID := '10000000-0000-0000-0000-000000000005'::uuid;

BEGIN
  -- =====================================================
  -- 1. CLUB
  -- =====================================================
  -- Supprimer d'abord tout club existant avec cet ID ou cet api_key pour éviter les conflits
  DELETE FROM clubs WHERE id = club_id_var OR api_key = 'test-api-key-12345';
  
  INSERT INTO clubs (id, nom, adresse, whatsapp_number, api_key, created_at, updated_at)
  VALUES (
    club_id_var,
    'Golf de Résonance',
    '123 Avenue du Golf, 75000 Paris, France',
    '+33612345678',
    'test-api-key-12345',
    NOW(),
    NOW()
  );

  -- =====================================================
  -- 2. COURSES (Parcours)
  -- =====================================================
  INSERT INTO courses (id, club_id, name, hole_count, is_active, created_at, updated_at)
  VALUES
    (course_ocean_id, club_id_var, 'L''Océan', 18, true, NOW(), NOW()),
    (course_foret_id, club_id_var, 'La Forêt', 9, true, NOW(), NOW())
  ON CONFLICT (id) DO UPDATE SET
    name = EXCLUDED.name,
    hole_count = EXCLUDED.hole_count,
    is_active = EXCLUDED.is_active,
    updated_at = NOW();

  -- =====================================================
  -- 3. PÔLES
  -- =====================================================
  INSERT INTO poles (id, club_id, name, label, icon, description, display_order, is_active, created_at, updated_at)
  VALUES
    (pole_sportif_id, club_id_var, 'SPORTIF', 'Exploitation Terrain', 'Flag', 'Pôle Sportif - Gestion des terrains et parcours', 1, true, NOW(), NOW()),
    (pole_hospitality_id, club_id_var, 'HOSPITALITY', 'Bâtiments & Hospitality', 'Building2', 'Pôle Hospitality - Gestion des bâtiments et services', 2, true, NOW(), NOW()),
    (pole_technique_id, club_id_var, 'TECHNIQUE', 'Technique', 'Wrench', 'Pôle Technique - Maintenance et équipements techniques', 3, true, NOW(), NOW()),
    (pole_infrastructure_id, club_id_var, 'INFRASTRUCTURE', 'Infrastructures & Accès', 'Road', 'Pôle Infrastructure - Gestion des infrastructures et accès', 4, true, NOW(), NOW())
  ON CONFLICT (club_id, name) DO UPDATE SET
    label = EXCLUDED.label,
    icon = EXCLUDED.icon,
    description = EXCLUDED.description,
    updated_at = NOW();

  -- =====================================================
  -- 4. DÉPARTEMENTS
  -- =====================================================
  INSERT INTO departments (id, club_id, name, description, is_active, created_at, updated_at)
  VALUES
    (dept_espaces_verts_id, club_id_var, 'Espaces Verts', 'Département gestion des espaces verts', true, NOW(), NOW()),
    (dept_maintenance_id, club_id_var, 'Maintenance', 'Département maintenance technique', true, NOW(), NOW())
  ON CONFLICT (club_id, name) DO UPDATE SET
    description = EXCLUDED.description,
    updated_at = NOW();

  -- =====================================================
  -- 5. CATÉGORIES
  -- =====================================================
  INSERT INTO categories (id, club_id, pole_id, pole, name, description, default_priority, is_active, display_order, created_at, updated_at)
  VALUES
    (cat_gazon_id, club_id_var, pole_sportif_id, 'SPORTIF', 'Gazon', 'Problèmes liés au gazon', 'Medium', true, 1, NOW(), NOW()),
    (cat_arrosage_id, club_id_var, pole_sportif_id, 'SPORTIF', 'Arrosage', 'Problèmes d''arrosage', 'High', true, 2, NOW(), NOW()),
    (cat_batiment_id, club_id_var, pole_hospitality_id, 'HOSPITALITY', 'Bâtiment', 'Problèmes dans les bâtiments', 'Medium', true, 1, NOW(), NOW()),
    (cat_climatisation_id, club_id_var, pole_hospitality_id, 'HOSPITALITY', 'Climatisation', 'Problèmes de climatisation', 'High', true, 2, NOW(), NOW())
  ON CONFLICT (club_id, pole, name) DO UPDATE SET
    pole_id = EXCLUDED.pole_id,
    description = EXCLUDED.description,
    default_priority = EXCLUDED.default_priority,
    updated_at = NOW();

  -- =====================================================
  -- 6. SOUS-CATÉGORIES
  -- =====================================================
  INSERT INTO subcategories (id, club_id, category_id, name, description, is_active, display_order, created_at, updated_at)
  VALUES
    (subcat_gazon_trou_id, club_id_var, cat_gazon_id, 'Trou spécifique', 'Gazon d''un trou particulier', true, 1, NOW(), NOW()),
    (subcat_gazon_tout_id, club_id_var, cat_gazon_id, 'Tout le parcours', 'Problème général sur tout le parcours', true, 2, NOW(), NOW()),
    (subcat_arrosage_sprinkler_id, club_id_var, cat_arrosage_id, 'Sprinkler défectueux', 'Problème avec un sprinkler', true, 1, NOW(), NOW()),
    (subcat_climatisation_salon_id, club_id_var, cat_climatisation_id, 'Salon club-house', 'Climatisation du salon', true, 1, NOW(), NOW())
  ON CONFLICT (club_id, category_id, name) DO UPDATE SET
    description = EXCLUDED.description,
    updated_at = NOW();

  -- =====================================================
  -- 7. LOCATIONS (QR CODES)
  -- =====================================================
  INSERT INTO locations (id, club_id, subcategory_id, name, code, description, tag, is_active, created_at, updated_at)
  VALUES
    -- QR Codes pour les trous (Gazon)
    (loc_trou_1_id, club_id_var, subcat_gazon_trou_id, 'Trou 1', 'QR-TROU-001', 'QR Code pour signaler un problème au trou 1', 'Exterieur', true, NOW(), NOW()),
    (loc_trou_5_id, club_id_var, subcat_gazon_trou_id, 'Trou 5', 'QR-TROU-005', 'QR Code pour signaler un problème au trou 5', 'Exterieur', true, NOW(), NOW()),
    (loc_trou_9_id, club_id_var, subcat_gazon_trou_id, 'Trou 9', 'QR-TROU-009', 'QR Code pour signaler un problème au trou 9', 'Exterieur', true, NOW(), NOW()),
    (loc_trou_18_id, club_id_var, subcat_gazon_trou_id, 'Trou 18', 'QR-TROU-018', 'QR Code pour signaler un problème au trou 18', 'Exterieur', true, NOW(), NOW()),
    -- QR Code pour arrosage
    (loc_sprinkler_1_id, club_id_var, subcat_arrosage_sprinkler_id, 'Sprinkler Zone A', 'QR-SPRINKLER-001', 'QR Code pour signaler un problème avec le sprinkler zone A', 'Exterieur', true, NOW(), NOW()),
    -- QR Code pour bâtiment
    (loc_salon_club_id, club_id_var, subcat_climatisation_salon_id, 'Salon Club-House', 'QR-SALON-001', 'QR Code pour signaler un problème dans le salon', 'Interieur', true, NOW(), NOW())
  ON CONFLICT (code) DO UPDATE SET
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    updated_at = NOW();

  -- =====================================================
  -- 8. STAFF (Équipe)
  -- =====================================================
  INSERT INTO staff (id, club_id, department_id, pole_id, pole, first_name, last_name, email, phone, role, role_type, is_active, created_at, updated_at)
  VALUES
    -- Admin
    (staff_admin_id, club_id_var, NULL, NULL, 'ALL', 'Admin', 'Principal', 'admin@golf-resonance.fr', '+33611111111', 'Administrateur', 'Admin', true, NOW(), NOW()),
    -- Pôle Sportif
    (staff_jean_id, club_id_var, dept_espaces_verts_id, pole_sportif_id, 'SPORTIF', 'Jean', 'Dubois', 'jean.dubois@golf-resonance.fr', '+33622222222', 'Greenkeeper', 'Staff', true, NOW(), NOW()),
    (staff_marie_id, club_id_var, dept_espaces_verts_id, pole_sportif_id, 'SPORTIF', 'Marie', 'Martin', 'marie.martin@golf-resonance.fr', '+33633333333', 'Jardinière', 'Staff', true, NOW(), NOW()),
    -- Pôle Hospitality
    (staff_pierre_id, club_id_var, dept_maintenance_id, pole_hospitality_id, 'HOSPITALITY', 'Pierre', 'Bernard', 'pierre.bernard@golf-resonance.fr', '+33644444444', 'Technicien', 'Staff', true, NOW(), NOW()),
    -- Pôle Technique
    (staff_sophie_id, club_id_var, dept_maintenance_id, pole_technique_id, 'TECHNIQUE', 'Sophie', 'Durand', 'sophie.durand@golf-resonance.fr', '+33655555555', 'Responsable Maintenance', 'Manager', true, NOW(), NOW())
  ON CONFLICT (id) DO UPDATE SET
    first_name = EXCLUDED.first_name,
    last_name = EXCLUDED.last_name,
    email = EXCLUDED.email,
    phone = EXCLUDED.phone,
    role = EXCLUDED.role,
    updated_at = NOW();

  -- =====================================================
  -- 9. INCIDENTS (Signalements)
  -- =====================================================
  INSERT INTO incidents (
    id, club_id, course_id, location_id, category_id, subcategory_id,
    pole_id, pole, hole_number, loop, category, description, priority, status,
    reported_by, assigned_to, ticket_code, is_active, created_at, resolved_at
  )
  VALUES
    -- Incident ouvert (gazon trou 1)
    (
      'ffffffff-0001-0001-0001-ffffffffffff'::uuid,
      club_id_var, course_ocean_id, loc_trou_1_id, cat_gazon_id, subcat_gazon_trou_id,
      pole_sportif_id, 'SPORTIF', 1, 'Aller', 'Gazon', 'Gazon en mauvais état au trou 1, besoin de réparation', 'Medium', 'OPEN',
      'QR Code', NULL, 'TKT-00000001', true, NOW() - INTERVAL '2 days', NULL
    ),
    -- Incident en cours (arrosage)
    (
      'ffffffff-0002-0002-0002-ffffffffffff'::uuid,
      club_id_var, course_ocean_id, loc_sprinkler_1_id, cat_arrosage_id, subcat_arrosage_sprinkler_id,
      pole_sportif_id, 'SPORTIF', NULL, NULL, 'Arrosage', 'Sprinkler ne fonctionne plus, zone sèche', 'High', 'IN_PROGRESS',
      'QR Code', staff_jean_id, 'TKT-00000002', true, NOW() - INTERVAL '1 day', NULL
    ),
    -- Incident résolu (gazon trou 9)
    (
      'ffffffff-0003-0003-0003-ffffffffffff'::uuid,
      club_id_var, course_ocean_id, loc_trou_9_id, cat_gazon_id, subcat_gazon_trou_id,
      pole_sportif_id, 'SPORTIF', 9, 'Retour', 'Gazon', 'Gazon en mauvais état au trou 9, zone tassée nécessitant réparation', 'Medium', 'RESOLVED',
      'Greenkeeper', staff_marie_id, 'TKT-00000003', true, NOW() - INTERVAL '5 days', NOW() - INTERVAL '3 days'
    ),
    -- Incident urgent (climatisation)
    (
      'ffffffff-0004-0004-0004-ffffffffffff'::uuid,
      club_id_var, NULL, loc_salon_club_id, cat_climatisation_id, subcat_climatisation_salon_id,
      pole_hospitality_id, 'HOSPITALITY', NULL, NULL, 'Climatisation', 'Climatisation en panne dans le salon, très chaud', 'Critical', 'IN_PROGRESS',
      'Staff', staff_pierre_id, 'TKT-00000004', true, NOW() - INTERVAL '3 hours', NULL
    ),
    -- Incident WhatsApp (gazon trou 18)
    (
      'ffffffff-0005-0005-0005-ffffffffffff'::uuid,
      club_id_var, course_ocean_id, loc_trou_18_id, cat_gazon_id, subcat_gazon_trou_id,
      pole_sportif_id, 'SPORTIF', 18, 'Retour', 'Gazon', 'Trou d''eau au trou 18, besoin d''intervention', 'High', 'OPEN',
      'WhatsApp', NULL, 'TKT-00000005', true, NOW() - INTERVAL '1 hour', NULL
    )
  ON CONFLICT (id) DO NOTHING;

  -- =====================================================
  -- 10. INCIDENT_ASSIGNEES (Multi-assignation)
  -- =====================================================
  INSERT INTO incident_assignees (incident_id, staff_id, assigned_at, assigned_by)
  VALUES
    -- Incident 2 assigné à Jean
    ('ffffffff-0002-0002-0002-ffffffffffff'::uuid, staff_jean_id, NOW() - INTERVAL '1 day', staff_admin_id),
    -- Incident 3 assigné à Marie
    ('ffffffff-0003-0003-0003-ffffffffffff'::uuid, staff_marie_id, NOW() - INTERVAL '5 days', staff_admin_id),
    -- Incident 4 assigné à Pierre
    ('ffffffff-0004-0004-0004-ffffffffffff'::uuid, staff_pierre_id, NOW() - INTERVAL '3 hours', staff_admin_id),
    -- Incident 4 aussi assigné à Sophie (multi-assignation)
    ('ffffffff-0004-0004-0004-ffffffffffff'::uuid, staff_sophie_id, NOW() - INTERVAL '2 hours', staff_admin_id)
  ON CONFLICT (incident_id, staff_id) DO NOTHING;

END $$;

-- =====================================================
-- VÉRIFICATION : Afficher les données insérées
-- =====================================================
SELECT '=== RÉSUMÉ DES DONNÉES INSÉRÉES ===' as info;

SELECT 'Clubs' as table_name, COUNT(*) as count FROM clubs
UNION ALL
SELECT 'Courses', COUNT(*) FROM courses
UNION ALL
SELECT 'Pôles', COUNT(*) FROM poles
UNION ALL
SELECT 'Départements', COUNT(*) FROM departments
UNION ALL
SELECT 'Catégories', COUNT(*) FROM categories
UNION ALL
SELECT 'Sous-catégories', COUNT(*) FROM subcategories
UNION ALL
SELECT 'Locations (QR)', COUNT(*) FROM locations
UNION ALL
SELECT 'Staff', COUNT(*) FROM staff
UNION ALL
SELECT 'Incidents', COUNT(*) FROM incidents
UNION ALL
SELECT 'Assignations', COUNT(*) FROM incident_assignees;
