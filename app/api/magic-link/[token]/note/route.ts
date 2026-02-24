import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"

export const dynamic = "force-dynamic"

/**
 * POST /api/magic-link/[token]/note
 * Enregistre une note interne sur l'incident
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await params
    const { note } = await request.json()
    const admin = createAdminClient()

    // Vérifier le magic link
    const { data: magicLink, error: linkError } = await admin
      .from("magic_links")
      .select("incident_id")
      .eq("token", token)
      .single()

    if (linkError || !magicLink) {
      return NextResponse.json({ error: "Lien invalide" }, { status: 404 })
    }

    // Mettre à jour la note
    const { error: updateError } = await admin
      .from("incidents")
      .update({ internal_note: note || null })
      .eq("id", magicLink.incident_id)

    if (updateError) {
      return NextResponse.json({ error: "Erreur mise à jour" }, { status: 500 })
    }

    return NextResponse.json({ success: true })
  } catch (error) {
    logger.error("magic-link/note", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
