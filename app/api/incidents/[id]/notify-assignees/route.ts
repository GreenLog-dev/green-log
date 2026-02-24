import { NextResponse } from "next/server"
import { logger } from "@/lib/logger"
import { notifyAssignedStaff } from "@/lib/whatsapp/notifications"

export const dynamic = "force-dynamic"

/**
 * POST /api/incidents/[id]/notify-assignees
 * Envoie une notification WhatsApp aux employés assignés
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id: incidentId } = await params
    const { staffIds, assignedBy } = await request.json()

    if (!staffIds || !Array.isArray(staffIds) || staffIds.length === 0) {
      return NextResponse.json({ error: "staffIds requis" }, { status: 400 })
    }

    // Lancer la notification en background
    notifyAssignedStaff(incidentId, staffIds, assignedBy || "le directeur").catch((err) =>
      logger.error("notify-assignees", err)
    )

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("notify-assignees", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
