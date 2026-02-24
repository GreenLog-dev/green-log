"use server"

import { logger } from "@/lib/logger"
import { createAdminClient } from "@/lib/supabase/admin"
import { revalidatePath } from "next/cache"

export type OnboardingTemplate = "golf-18-classique" | "golf-9-simple" | "multi-domaines"

const TEMPLATES: Record<
  OnboardingTemplate,
  {
    poles: { name: string; label: string; icon: string; description: string; display_order: number }[]
    categoriesByPole: Record<string, { name: string; default_priority: string; subcategories: { name: string; locations?: { name: string; code: string }[] }[] }[]>
    courses?: { name: string; hole_count: number; poleName: string }[]
  }
> = {
  "golf-18-classique": {
    poles: [
      { name: "SPORTIF", label: "Exploitation Terrain", icon: "Flag", description: "Gestion des terrains et parcours", display_order: 1 },
      { name: "HOSPITALITY", label: "Bâtiments & Hospitality", icon: "Building2", description: "Bâtiments et services", display_order: 2 },
      { name: "TECHNIQUE", label: "Technique", icon: "Wrench", description: "Maintenance et équipements", display_order: 3 },
      { name: "INFRASTRUCTURE", label: "Infrastructures & Accès", icon: "Road", description: "Infrastructures et accès", display_order: 4 },
    ],
    categoriesByPole: {
      SPORTIF: [
        { name: "Gazon", default_priority: "Medium", subcategories: [{ name: "Trou spécifique" }, { name: "Tout le parcours" }] },
        { name: "Arrosage", default_priority: "High", subcategories: [{ name: "Sprinkler", locations: [{ name: "Sprinkler Zone A", code: "QR-SPRINKLER-001" }] }] },
      ],
      HOSPITALITY: [
        { name: "Bâtiment", default_priority: "Medium", subcategories: [{ name: "Pièces communes" }] },
        { name: "Climatisation", default_priority: "High", subcategories: [{ name: "Salon club-house", locations: [{ name: "Salon Club-House", code: "QR-SALON-001" }] }] },
      ],
      TECHNIQUE: [
        { name: "Maintenance", default_priority: "Medium", subcategories: [{ name: "Équipements" }] },
      ],
      INFRASTRUCTURE: [
        { name: "Parking", default_priority: "Low", subcategories: [{ name: "Parking" }] },
        { name: "Voierie", default_priority: "Medium", subcategories: [{ name: "Accès" }] },
      ],
    },
    courses: [
      { name: "L'Océan", hole_count: 18, poleName: "SPORTIF" },
      { name: "La Forêt", hole_count: 9, poleName: "SPORTIF" },
    ],
  },
  "golf-9-simple": {
    poles: [
      { name: "SPORTIF", label: "Exploitation Terrain", icon: "Flag", description: "Terrains et parcours", display_order: 1 },
      { name: "HOSPITALITY", label: "Bâtiments", icon: "Building2", description: "Bâtiments et services", display_order: 2 },
    ],
    categoriesByPole: {
      SPORTIF: [
        { name: "Gazon", default_priority: "Medium", subcategories: [{ name: "Général" }] },
        { name: "Arrosage", default_priority: "High", subcategories: [{ name: "Général" }] },
      ],
      HOSPITALITY: [
        { name: "Bâtiment", default_priority: "Medium", subcategories: [{ name: "Général" }] },
      ],
    },
    courses: [{ name: "Parcours principal", hole_count: 9, poleName: "SPORTIF" }],
  },
  "multi-domaines": {
    poles: [
      { name: "SPORTIF", label: "Exploitation Terrain", icon: "Flag", description: "Terrains et parcours", display_order: 1 },
      { name: "HOSPITALITY", label: "Bâtiments & Hospitality", icon: "Building2", description: "Bâtiments et services", display_order: 2 },
      { name: "TECHNIQUE", label: "Technique", icon: "Wrench", description: "Maintenance", display_order: 3 },
      { name: "INFRASTRUCTURE", label: "Infrastructures", icon: "Road", description: "Infrastructures", display_order: 4 },
    ],
    categoriesByPole: {
      SPORTIF: [
        { name: "Gazon", default_priority: "Medium", subcategories: [{ name: "Général" }] },
        { name: "Arrosage", default_priority: "High", subcategories: [{ name: "Général" }] },
      ],
      HOSPITALITY: [
        { name: "Bâtiment", default_priority: "Medium", subcategories: [{ name: "Général" }] },
        { name: "Climatisation", default_priority: "High", subcategories: [{ name: "Général" }] },
      ],
      TECHNIQUE: [
        { name: "Maintenance", default_priority: "Medium", subcategories: [{ name: "Général" }] },
      ],
      INFRASTRUCTURE: [
        { name: "Parking", default_priority: "Low", subcategories: [{ name: "Général" }] },
        { name: "Voierie", default_priority: "Medium", subcategories: [{ name: "Général" }] },
      ],
    },
    courses: [
      { name: "Parcours 18 trous", hole_count: 18, poleName: "SPORTIF" },
      { name: "Parcours 9 trous", hole_count: 9, poleName: "SPORTIF" },
    ],
  },
}

export interface ApplyTemplateResult {
  success: boolean
  error?: string
  created?: { poles: number; courses: number; categories: number; subcategories: number; locations: number }
}

export async function applyOnboardingTemplate(
  clubId: string,
  template: OnboardingTemplate
): Promise<ApplyTemplateResult> {
  try {
    const admin = createAdminClient()
    const tpl = TEMPLATES[template]
    const created = { poles: 0, courses: 0, categories: 0, subcategories: 0, locations: 0 }

    const poleIds: Record<string, string> = {}

    for (const pole of tpl.poles) {
      const { data: existing } = await admin.from("poles").select("id").eq("club_id", clubId).eq("name", pole.name).single()
      if (existing) {
        poleIds[pole.name] = existing.id
        continue
      }

      const { data: inserted } = await admin
        .from("poles")
        .insert({
          club_id: clubId,
          name: pole.name,
          label: pole.label,
          icon: pole.icon,
          description: pole.description,
          display_order: pole.display_order,
          is_active: true,
        })
        .select("id")
        .single()

      if (inserted) {
        poleIds[pole.name] = inserted.id
        created.poles++
      }
    }

    if (tpl.courses) {
      for (const c of tpl.courses) {
        const poleId = poleIds[c.poleName]
        const { data: courseData } = await admin
          .from("courses")
          .insert({
            club_id: clubId,
            name: c.name,
            hole_count: c.hole_count,
            pole_id: poleId ?? null,
            is_active: true,
          })
          .select("id")
          .single()
        if (courseData) created.courses++
      }
    }

    for (const pole of tpl.poles) {
      const poleId = poleIds[pole.name]
      if (!poleId) continue

      const cats = tpl.categoriesByPole[pole.name as keyof typeof tpl.categoriesByPole]
      if (!cats) continue

      for (let i = 0; i < cats.length; i++) {
        const cat = cats[i]
        const { data: catData } = await admin
          .from("categories")
          .insert({
            club_id: clubId,
            pole_id: poleId,
            pole: pole.name,
            name: cat.name,
            description: `${cat.name} - ${pole.label}`,
            default_priority: cat.default_priority,
            display_order: i + 1,
            is_active: true,
          })
          .select("id")
          .single()

        if (!catData) continue
        created.categories++

        for (let j = 0; j < cat.subcategories.length; j++) {
          const sub = cat.subcategories[j]
          const { data: subData } = await admin
            .from("subcategories")
            .insert({
              club_id: clubId,
              category_id: catData.id,
              name: sub.name,
              description: sub.name,
              display_order: j + 1,
              is_active: true,
            })
            .select("id")
            .single()

          if (!subData) continue
          created.subcategories++

          if (sub.locations) {
            for (let k = 0; k < sub.locations.length; k++) {
              const loc = sub.locations[k]
              const code = loc.code || `QR-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`
              await admin.from("locations").insert({
                club_id: clubId,
                subcategory_id: subData.id,
                name: loc.name,
                code,
                is_active: true,
              })
              created.locations++
            }
          }
        }
      }
    }

    revalidatePath("/onboarding")
    revalidatePath("/")
    revalidatePath("/admin/configuration")

    return { success: true, created }
  } catch (error: unknown) {
    logger.error("onboarding.applyTemplate", error)
    return {
      success: false,
      error: error instanceof Error ? error.message : "Erreur lors de l'application du template",
    }
  }
}
