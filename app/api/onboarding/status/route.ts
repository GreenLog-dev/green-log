import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { logger } from "@/lib/logger"

/**
 * GET /api/onboarding/status
 * Retourne si le golf du manager a besoin d'onboarding (aucun pôle configuré)
 */
export async function GET() {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error

    const { user } = ctxResult
    if (user.role !== "manager" || !user.golfId) {
      return NextResponse.json({ needsOnboarding: false })
    }

    const admin = createAdminClient()

    const { data: clubs } = await admin
      .from("clubs")
      .select("id, nom")
      .eq("golf_id", user.golfId)
      .limit(1)
    const club = clubs?.[0]
    if (!club) {
      return NextResponse.json({
        needsOnboarding: true,
        clubId: null,
        golfId: user.golfId,
        golfName: null,
      })
    }

    const { count } = await admin
      .from("poles")
      .select("id", { count: "exact", head: true })
      .eq("club_id", club.id)
      .eq("is_active", true)

    const { data: golf } = await admin
      .from("golfs")
      .select("name")
      .eq("id", user.golfId)
      .single()

    const needsOnboarding = (count ?? 0) === 0

    return NextResponse.json({
      needsOnboarding,
      clubId: club.id,
      golfId: user.golfId,
      golfName: golf?.name ?? null,
    })
  } catch (error) {
    logger.error("onboarding/status", error)
    return NextResponse.json({ needsOnboarding: false })
  }
}
