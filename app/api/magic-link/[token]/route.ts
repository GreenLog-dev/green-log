import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"
import { headers } from "next/headers"

export const dynamic = "force-dynamic"

/**
 * GET /api/magic-link/[token]
 * Récupère les données de l'incident via le magic link
 * Enregistre la vue du lien
 */
export async function GET(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const admin = createAdminClient()

    // Récupérer le magic link
    const { data: magicLink, error: linkError } = await admin
      .from("magic_links")
      .select("id, incident_id, staff_id")
      .eq("token", token)
      .single()

    if (linkError || !magicLink) {
      return NextResponse.json({ error: "Lien invalide" }, { status: 404 })
    }

    // Mettre à jour les stats de vue
    await admin
      .from("magic_links")
      .update({
        last_accessed_at: new Date().toISOString(),
        access_count: (magicLink as any).access_count + 1 || 1,
      })
      .eq("id", magicLink.id)

    // Enregistrer la vue
    const headersList = await headers()
    const ip = headersList.get("x-forwarded-for") || headersList.get("x-real-ip") || "unknown"
    const userAgent = headersList.get("user-agent") || "unknown"

    await admin.from("magic_link_views").insert({
      magic_link_id: magicLink.id,
      ip_address: ip.split(",")[0].trim(),
      user_agent: userAgent,
    })

    // Récupérer l'incident
    const { data: incident, error: incidentError } = await admin
      .from("incidents")
      .select(`
        id, ticket_code, description, category, priority, status,
        photo_url, pole, pole_id, location, location_id, reported_by,
        internal_note, created_at, resolved_at, golf_id, club_id
      `)
      .eq("id", magicLink.incident_id)
      .single()

    if (incidentError || !incident) {
      return NextResponse.json({ error: "Incident non trouvé" }, { status: 404 })
    }

    // Récupérer le nom du golf
    const { data: golf } = await admin
      .from("golfs")
      .select("name")
      .eq("id", incident.golf_id)
      .single()

    // Récupérer le nom du lieu si location_id
    let locationName: string | null = null
    if (incident.location_id) {
      const { data: loc } = await admin
        .from("locations")
        .select("name")
        .eq("id", incident.location_id)
        .single()
      locationName = loc?.name || null
    }

    // Récupérer les infos du staff si lié
    let staff: { id: string; first_name: string; last_name: string } | null = null
    let isAlreadyAssigned = false
    if (magicLink.staff_id) {
      const { data: staffData } = await admin
        .from("staff")
        .select("id, first_name, last_name")
        .eq("id", magicLink.staff_id)
        .single()
      staff = staffData || null

      // Vérifier si ce staff est déjà assigné à cet incident
      if (staff) {
        const { data: assignee } = await admin
          .from("incident_assignees")
          .select("id")
          .eq("incident_id", magicLink.incident_id)
          .eq("staff_id", staff.id)
          .maybeSingle()
        isAlreadyAssigned = !!assignee
      }
    }

    return NextResponse.json({
      incident,
      staff,
      golfName: golf?.name || "Golf",
      locationName: locationName || incident.location,
      isAlreadyAssigned,
    })
  } catch (error) {
    logger.error("magic-link", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
