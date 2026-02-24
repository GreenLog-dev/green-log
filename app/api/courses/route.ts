import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { logger } from "@/lib/logger"

export async function GET(request: Request) {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error

    const { user } = ctxResult
    const admin = createAdminClient()
    const { searchParams } = new URL(request.url)
    const clubIdParam = searchParams.get("club_id")
    const golfIdParam = searchParams.get("golf_id")
    const activeOnly = searchParams.get("active_only") === "true"

    let clubId = clubIdParam
    if (!clubId && user.role === "manager" && user.golfId) {
      const { data: firstClub } = await admin
        .from("clubs")
        .select("id")
        .eq("golf_id", user.golfId)
        .limit(1)
        .maybeSingle()
      clubId = firstClub?.id ?? null
    }
    if (!clubId && user.role === "super-admin") {
      let clubsQuery = admin.from("clubs").select("id")
      if (golfIdParam) clubsQuery = clubsQuery.eq("golf_id", golfIdParam)
      const { data: firstClub } = await clubsQuery.limit(1).maybeSingle()
      clubId = firstClub?.id ?? null
    }

    if (!clubId) {
      return NextResponse.json([])
    }

    let query = admin
      .from("courses")
      .select("*")
      .eq("club_id", clubId)
      .order("name", { ascending: true })

    if (activeOnly) query = query.eq("is_active", true)

    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data ?? [])
  } catch (error) {
    logger.error("api/courses", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}

export async function POST(request: Request) {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error

    const { user } = ctxResult
    const admin = createAdminClient()
    const body = await request.json()
    const clubId = body?.club_id

    if (!clubId) {
      return NextResponse.json({ error: "club_id requis" }, { status: 400 })
    }

    if (user.role === "manager" && user.golfId) {
      const { data: club } = await admin
        .from("clubs")
        .select("id")
        .eq("id", clubId)
        .eq("golf_id", user.golfId)
        .single()
      if (!club) {
        return NextResponse.json({ error: "Club non trouvé" }, { status: 404 })
      }
    }

    const { data, error } = await admin
      .from("courses")
      .insert({
        club_id: clubId,
        name: body.name,
        hole_count: body.hole_count,
        is_active: body.is_active !== undefined ? body.is_active : true,
      })
      .select()
      .single()

    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data, { status: 201 })
  } catch (error) {
    logger.error("api/courses", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
