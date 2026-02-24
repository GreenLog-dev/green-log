import { NextResponse } from "next/server"
import { logger } from "@/lib/logger"
import { notifyStatusChange } from "@/lib/whatsapp/notifications"

export const dynamic = "force-dynamic"

/**
 * POST /api/incidents/[id]/notify-status
 * Notifie les autres assignés d'un changement de statut
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: incidentId } = await params
    const { newStatus, changedByStaffId } = await request.json()

    if (!newStatus) {
      return NextResponse.json({ error: "newStatus requis" }, { status: 400 })
    }

    // Lancer la notification en background
    if (changedByStaffId) {
      notifyStatusChange(incidentId, newStatus, changedByStaffId).catch((e) => logger.error("notify-status", e))
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("notify-status", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
