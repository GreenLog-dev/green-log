import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { insertAuditLog } from "@/lib/audit"
import { logger } from "@/lib/logger"

/**
 * POST /api/onboarding/complete
 * Marque l'onboarding comme terminé pour le club du manager
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const { data: { user } } = await supabase.auth.getUser()
    if (!user) {
      return NextResponse.json({ error: "Non authentifié" }, { status: 401 })
    }

    const admin = createAdminClient()
    const { data: profile } = await admin
      .from("profiles")
      .select("role, golf_id")
      .eq("id", user.id)
      .single()

    if (profile?.role !== "manager" || !profile.golf_id) {
      return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
    }

    const { data: clubs } = await admin
      .from("clubs")
      .select("id")
      .eq("golf_id", profile.golf_id)
      .limit(1)

    const clubId = clubs?.[0]?.id
    if (!clubId) {
      return NextResponse.json({ error: "Club non trouvé" }, { status: 404 })
    }

    const { error } = await admin
      .from("clubs")
      .update({ onboarding_completed: true })
      .eq("id", clubId)

    if (error) throw error

    await insertAuditLog({
      golfId: profile.golf_id,
      userId: user.id,
      type: "onboarding_completed",
      details: { club_id: clubId },
    })

    return NextResponse.json({ success: true })
  } catch (error: unknown) {
    logger.error("onboarding/complete", error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : "Erreur" },
      { status: 500 }
    )
  }
}
