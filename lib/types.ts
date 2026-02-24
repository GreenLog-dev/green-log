// Types pour les enums (remplace @prisma/client)
export type IncidentCategory = string
export type Priority = "Low" | "Medium" | "High" | "Critical"
export type IncidentStatus = string
export type Loop = "Aller" | "Retour"
export type LocationTag = "Interieur" | "Exterieur"
export type StaffRoleType = "Admin" | "Manager" | "Staff"

// Types legacy (à déprécier progressivement - utilisez les entités de la DB)
export type PoleType = string
export type StaffPole = PoleType | "ALL"

export interface Course {
  id: string
  club_id: string
  name: string
  hole_count: number
  is_active: boolean
  created_at: string
  updated_at: string
}

// Multi-tenancy
export type ProfileRole = "super-admin" | "manager"

export interface Golf {
  id: string
  name: string
  slug: string
  created_at: string
}

export interface Profile {
  id: string
  golf_id: string | null
  email: string
  role: ProfileRole
  created_at: string
  updated_at: string
}

export interface Incident {
  id: string
  created_at: string
  club_id: string
  golf_id?: string // Multi-tenant
  course_id?: string | null
  hole_number?: number | null
  loop?: Loop
  category?: IncidentCategory | null // À déprécier - utiliser category_id
  description: string | null
  photo_url: string | null
  priority: Priority
  status: IncidentStatus
  reported_by: string | null
  in_progress_at?: string | null
  resolved_at: string | null
  internal_note?: string | null
  location?: string | null // À déprécier - utiliser location_id
  pole?: string | null // Legacy - à déprécier, utiliser pole_id via category
  is_active?: boolean | null // Actif ou non (pour filtrage)
  
  // Nouveaux champs Enterprise
  location_id?: string | null
  category_id?: string | null
  subcategory_id?: string | null
  pole_id?: string | null // Référence vers poles via category
  assigned_to?: string | null // Staff ID
  estimated_cost?: number | null // En euros
  time_spent_minutes?: number | null
  ticket_code?: string | null // Code unique pour QR code (UUID généré)
}

export interface Club {
  id: string
  nom: string
  adresse: string | null
  logo: string | null
  primary_color?: string | null
  whatsapp_number: string | null
  api_key: string | null
  latitude?: number | null
  longitude?: number | null
  created_at: string
  updated_at: string
}

// Nouveaux types pour l'architecture Enterprise (Data-Driven)
export interface Pole {
  id: string
  club_id: string
  name: string
  label: string
  icon: string | null
  description: string | null
  display_order: number
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Department {
  id: string
  club_id: string
  name: string
  description: string | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Category {
  id: string
  club_id: string
  pole: string // Legacy - à déprécier, utiliser pole_id
  pole_id: string | null // Nouveau - référence vers la table poles
  name: string
  description: string | null
  default_priority: Priority | null
  is_active: boolean
  display_order: number
  created_at: string
  updated_at: string
}

export interface Subcategory {
  id: string
  club_id: string
  category_id: string
  name: string
  description: string | null
  is_active: boolean
  display_order: number
  created_at: string
  updated_at: string
}

export interface Location {
  id: string
  club_id: string
  subcategory_id: string
  name: string
  code: string // Code unique pour QR code
  description: string | null
  tag: LocationTag | null
  is_active: boolean
  created_at: string
  updated_at: string
}

export interface Staff {
  id: string
  club_id: string
  department_id: string | null
  first_name: string
  last_name: string
  email: string | null
  phone: string | null
  pole: StaffPole | null // Legacy - à déprécier, utiliser pole_id
  pole_id: string | null // Nouveau - référence vers la table poles
  role: string | null // Nom du rôle (ex: "Chef d'équipe")
  role_type: StaffRoleType | null // Type de rôle: Admin, Manager, Staff
  is_active: boolean
  created_at: string
  updated_at: string
}
