import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"

export const dynamic = "force-dynamic"

/**
 * POST /api/magic-link/[token]/assign
 * Auto-assigne le staff lié au magic link
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const { staffId } = await request.json()
    const admin = createAdminClient()

    // Vérifier le magic link
    const { data: magicLink, error: linkError } = await admin
      .from("magic_links")
      .select("incident_id, staff_id")
      .eq("token", token)
      .single()

    if (linkError || !magicLink) {
      return NextResponse.json({ error: "Lien invalide" }, { status: 404 })
    }

    const effectiveStaffId = staffId || magicLink.staff_id
    if (!effectiveStaffId) {
      return NextResponse.json({ error: "Pas de staff associé" }, { status: 400 })
    }

    // Ajouter dans incident_assignees (ignorer si déjà assigné)
    const { error: assignError } = await admin
      .from("incident_assignees")
      .upsert(
        {
          incident_id: magicLink.incident_id,
          staff_id: effectiveStaffId,
          assigned_at: new Date().toISOString(),
        },
        { onConflict: "incident_id,staff_id" }
      )

    if (assignError && assignError.code !== "23505") {
      logger.error("magic-link/assign", assignError)
      return NextResponse.json({ error: "Erreur assignation" }, { status: 500 })
    }

    // Mettre à jour aussi assigned_to legacy pour compatibilité
    await admin
      .from("incidents")
      .update({ assigned_to: effectiveStaffId })
      .eq("id", magicLink.incident_id)
      .is("assigned_to", null) // Seulement si pas déjà assigné

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("magic-link/assign", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
