import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { logger } from "@/lib/logger"

async function resolveClubId(
  user: { role: string; golfId: string | null },
  clubIdParam: string | null,
  golfIdParam?: string | null
) {
  if (clubIdParam) return clubIdParam
  const admin = createAdminClient()
  if (user.role === "manager" && user.golfId) {
    const { data } = await admin
      .from("clubs")
      .select("id")
      .eq("golf_id", user.golfId)
      .limit(1)
      .maybeSingle()
    return data?.id ?? null
  }
  if (user.role === "super-admin") {
    let q = admin.from("clubs").select("id").limit(1)
    if (golfIdParam) q = q.eq("golf_id", golfIdParam)
    const { data } = await q.maybeSingle()
    return data?.id ?? null
  }
  return null
}

export async function GET(request: Request) {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error

    const { user } = ctxResult
    const admin = createAdminClient()
    const { searchParams } = new URL(request.url)
    const clubIdParam = searchParams.get("club_id")
    const golfIdParam = searchParams.get("golf_id")
    const courseId = searchParams.get("course_id")

    const clubId = await resolveClubId(user, clubIdParam, golfIdParam)
    if (!clubId) {
      return NextResponse.json({ activity24h: 0, hotSpot: null, archivePhotos: 0 })
    }

    const base = () => {
      let q = admin.from("incidents").select("*").eq("club_id", clubId)
      if (user.role === "manager" && user.golfId) q = q.eq("golf_id", user.golfId)
      if (courseId && courseId !== "all") q = q.eq("course_id", courseId)
      return q
    }

    const yesterday = new Date()
    yesterday.setDate(yesterday.getDate() - 1)
    yesterday.setHours(0, 0, 0, 0)

    const weekAgo = new Date()
    weekAgo.setDate(weekAgo.getDate() - 7)
    weekAgo.setHours(0, 0, 0, 0)

    const monthAgo = new Date()
    monthAgo.setMonth(monthAgo.getMonth() - 1)
    monthAgo.setHours(0, 0, 0, 0)

    const { data: incidents24h } = await base().gte("created_at", yesterday.toISOString())
    const { data: incidentsWeek } = await base()
      .gte("created_at", weekAgo.toISOString())
      .select("hole_number")
    const { data: incidentsMonth } = await base()
      .gte("created_at", monthAgo.toISOString())
      .not("photo_url", "is", null)
      .select("photo_url")

    const holeCounts: Record<number, number> = {}
    incidentsWeek?.forEach((inc: { hole_number?: number }) => {
      if (inc.hole_number != null) {
        holeCounts[inc.hole_number] = (holeCounts[inc.hole_number] || 0) + 1
      }
    })

    const hotSpot = Object.entries(holeCounts).reduce<number | null>(
      (max, [hole, count]) =>
        max === null || count > (holeCounts[max] || 0) ? parseInt(hole) : max,
      null
    )

    return NextResponse.json({
      activity24h: incidents24h?.length || 0,
      hotSpot,
      archivePhotos: incidentsMonth?.length || 0,
    })
  } catch (error) {
    logger.error("api/stats/kpi", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
