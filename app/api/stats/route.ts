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
      return NextResponse.json({
        activeIncidents: 0,
        urgentIncidents: 0,
        resolutionRate: 0,
        lastReleve: null,
      })
    }

    const sevenDaysAgo = new Date()
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7)

    const base = () => {
      let q = admin.from("incidents").select("id").eq("club_id", clubId)
      if (user.role === "manager" && user.golfId) q = q.eq("golf_id", user.golfId)
      if (courseId) q = q.eq("course_id", courseId)
      return q
    }

    const { data: activeIncidents } = await base().in("status", ["Open", "In_Progress"])

    const { data: urgentIncidents } = await base()
      .in("status", ["Open", "In_Progress"])
      .in("priority", ["High", "Critical"])

    const { data: resolvedIncidents } = await base()
      .eq("status", "Resolved")
      .gte("created_at", sevenDaysAgo.toISOString())

    const { data: totalIncidents } = await base().gte(
      "created_at",
      sevenDaysAgo.toISOString()
    )

    const total = totalIncidents?.length || 0
    const resolved = resolvedIncidents?.length || 0

    let lastQ = admin.from("incidents").select("created_at").eq("club_id", clubId)
    if (user.role === "manager" && user.golfId) lastQ = lastQ.eq("golf_id", user.golfId)
    if (courseId) lastQ = lastQ.eq("course_id", courseId)
    const { data: lastIncident } = await lastQ
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle()

    return NextResponse.json({
      activeIncidents: activeIncidents?.length || 0,
      urgentIncidents: urgentIncidents?.length || 0,
      resolutionRate: total > 0 ? Math.round((resolved / total) * 100) : 0,
      lastReleve: lastIncident?.created_at ?? null,
    })
  } catch (error) {
    logger.error("api/stats", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
