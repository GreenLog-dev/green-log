// Types étendus pour l'architecture Enterprise avec relations
import {
  Department,
  Category,
  Subcategory,
  Location,
  Staff,
  Incident,
  Pole,
  Priority,
  LocationTag,
  StaffPole,
} from "./types"

export interface CategoryWithRelations extends Category {
  subcategories?: Subcategory[]
}

export interface SubcategoryWithRelations extends Subcategory {
  category?: Category
  locations?: Location[]
}

export interface LocationWithRelations extends Location {
  subcategory?: SubcategoryWithRelations
  category?: Category
  pole?: Pole
}

export interface IncidentWithRelations extends Omit<Incident, "location" | "category"> {
  location?: LocationWithRelations | null
  category?: Category | null
  subcategory?: Subcategory | null
  assigned_staff?: Staff | null
}

export interface DepartmentWithStaff extends Department {
  staff?: Staff[]
}

export interface StaffWithDepartment extends Staff {
  department?: Department | null
}

// Types pour les statistiques par pôle
export interface PoleStatistics {
  pole: Pole
  totalOpen: number
  inProgress: number
  waitingParts: number
  resolved: number
  totalCost: number
  totalTimeSpent: number
  averageResolutionTime: number // en minutes
}

// Types pour les formulaires d'administration
export interface CreateDepartmentInput {
  name: string
  description?: string
}

export interface CreateCategoryInput {
  pole: Pole
  name: string
  description?: string
  default_priority?: Priority
  display_order?: number
}

export interface CreateSubcategoryInput {
  category_id: string
  name: string
  description?: string
  display_order?: number
}

export interface CreateLocationInput {
  subcategory_id: string
  name: string
  code: string
  description?: string
  tag?: LocationTag
}

export interface CreateStaffInput {
  department_id?: string
  first_name: string
  last_name: string
  email?: string
  phone?: string
  pole?: StaffPole
  role?: string
}

// Types pour la navigation Bento Grid
export interface NavigationTile {
  id: string
  title: string
  description: string
  icon: string
  href: string
  color: string
  stats?: {
    label: string
    value: number | string
  }
}
