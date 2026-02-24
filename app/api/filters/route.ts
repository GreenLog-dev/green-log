import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { logger } from "@/lib/logger"

/**
 * GET /api/filters?club_id=xxx
 * Retourne poles, categories, locations, courses pour le club (domaine multi-pôles)
 */
export async function GET(request: Request) {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error

    const { user } = ctxResult
    const admin = createAdminClient()
    const { searchParams } = new URL(request.url)
    const clubIdParam = searchParams.get("club_id")

    let clubId: string | null = null
    if (user.role === "manager" && user.golfId) {
      const { data: clubs } = await admin.from("clubs").select("id").eq("golf_id", user.golfId).limit(1)
      clubId = clubs?.[0]?.id ?? null
    } else if (clubIdParam) {
      clubId = clubIdParam
    } else {
      const { data: clubs } = await admin.from("clubs").select("id").limit(1)
      clubId = clubs?.[0]?.id ?? null
    }

    if (!clubId) {
      return NextResponse.json({ poles: [], categories: [], locations: [], courses: [] })
    }

    const [polesRes, categoriesRes, locationsRes, coursesRes] = await Promise.allSettled([
      admin.from("poles").select("id, name, label, display_order").eq("club_id", clubId).eq("is_active", true).order("display_order").order("name"),
      admin.from("categories").select("id, name, pole_id").eq("club_id", clubId).eq("is_active", true).order("name"),
      admin.from("locations").select("id, name, code").eq("club_id", clubId).eq("is_active", true).order("name"),
      admin.from("courses").select("id, name, hole_count").eq("club_id", clubId).eq("is_active", true).order("name"),
    ])

    const poles = polesRes.status === "fulfilled" ? (polesRes.value.data ?? []) : []
    const categories = categoriesRes.status === "fulfilled" ? (categoriesRes.value.data ?? []) : []
    const locations = locationsRes.status === "fulfilled" ? (locationsRes.value.data ?? []) : []
    const courses = coursesRes.status === "fulfilled" ? (coursesRes.value.data ?? []) : []

    return NextResponse.json({ poles, categories, locations, courses })
  } catch (error) {
    logger.error("api/filters", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
