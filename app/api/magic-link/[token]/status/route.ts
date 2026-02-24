import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"
import { notifyStatusChange } from "@/lib/whatsapp/notifications"

export const dynamic = "force-dynamic"

/**
 * POST /api/magic-link/[token]/status
 * Met à jour le statut de l'incident
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const { status, staffId } = await request.json()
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

    // Mettre à jour le statut
    const updateData: Record<string, any> = { status }
    if (status === "RESOLVED") {
      updateData.resolved_at = new Date().toISOString()
    }

    const { error: updateError } = await admin
      .from("incidents")
      .update(updateData)
      .eq("id", magicLink.incident_id)

    if (updateError) {
      return NextResponse.json({ error: "Erreur mise à jour" }, { status: 500 })
    }

    // Notifier les autres assignés du changement de statut
    const effectiveStaffId = staffId || magicLink.staff_id
    if (effectiveStaffId) {
      // Lancer en background (ne pas bloquer la réponse)
      notifyStatusChange(magicLink.incident_id, status, effectiveStaffId).catch((err) =>
        logger.error("magic-link/status", err)
      )
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("magic-link/status", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
