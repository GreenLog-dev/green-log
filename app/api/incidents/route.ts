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
    const courseId = searchParams.get("course_id")
    const status = searchParams.get("status")
    const poleId = searchParams.get("pole_id")
    const pole = searchParams.get("pole")
    const categoryIdsParam = searchParams.get("category_ids")
    const limitParam = searchParams.get("limit")
    const offsetParam = searchParams.get("offset")

    let query = admin
      .from("incidents")
      .select("*")
      .order("created_at", { ascending: false })

    const buildStatusVariants = (raw: string) => {
      const s = raw.trim()
      const variants = new Set<string>()
      if (!s) return []

      variants.add(s)
      variants.add(s.toUpperCase())
      variants.add(s.toLowerCase())
      variants.add(s.charAt(0).toUpperCase() + s.slice(1).toLowerCase())

      // Variantes historiques constatées dans le codebase / base
      switch (s.toUpperCase()) {
        case "OPEN":
          variants.add("Open")
          break
        case "IN_PROGRESS":
          variants.add("In_Progress")
          break
        case "RESOLVED":
          variants.add("Resolved")
          break
        case "ARCHIVED":
          variants.add("Archived")
          break
      }

      return Array.from(variants)
    }

    if (user.role === "manager") {
      if (!user.golfId) {
        return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
      }
      query = query.eq("golf_id", user.golfId)
    } else if (user.role === "super-admin") {
      if (golfIdParam) {
        query = query.eq("golf_id", golfIdParam)
      } else if (clubIdParam) {
        query = query.eq("club_id", clubIdParam)
      }
    }

    if (courseId) query = query.eq("course_id", courseId)
    if (status) {
      const statuses = status
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)

      const allVariants = new Set<string>()
      for (const s of statuses) {
        for (const v of buildStatusVariants(s)) allVariants.add(v)
      }

      const list = Array.from(allVariants)
      if (list.length === 1) query = query.eq("status", list[0])
      else if (list.length > 1) query = query.in("status", list)
    }

    // Filtre pôle / catégories
    // Important: sur les pages Pôles, on veut inclure:
    // - incidents "enterprise" (pole_id / category_id)
    // - incidents legacy (champ texte pole, parfois sans category_id)
    //
    // Donc si on a à la fois poleId/pole ET category_ids, on fait un OR global.
    if (categoryIdsParam && (poleId || pole)) {
      const categoryIds = categoryIdsParam
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean)
      const orParts: string[] = []
      if (poleId) orParts.push(`pole_id.eq.${poleId}`)
      if (pole) orParts.push(`pole.eq.${pole}`)
      if (categoryIds.length > 0) {
        orParts.push(`category_id.in.(${categoryIds.join(",")})`)
      }
      if (orParts.length > 0) query = query.or(orParts.join(","))
    } else {
      // Filtre pôle (inclut legacy via champ texte pole)
      if (poleId && pole) {
        query = query.or(`pole_id.eq.${poleId},pole.eq.${pole}`)
      } else if (poleId) {
        query = query.eq("pole_id", poleId)
      } else if (pole) {
        query = query.eq("pole", pole)
      }

      // Filtre catégories (optionnel)
      if (categoryIdsParam) {
        const categoryIds = categoryIdsParam
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean)
        if (categoryIds.length > 0) query = query.in("category_id", categoryIds)
      }
    }

    // Pagination (évite la limite implicite PostgREST quand il y a beaucoup de lignes)
    const clampInt = (value: string | null, fallback: number, min: number, max: number) => {
      const n = value == null ? NaN : Number.parseInt(value, 10)
      if (!Number.isFinite(n)) return fallback
      return Math.min(max, Math.max(min, n))
    }
    const limit = clampInt(limitParam, 1000, 1, 5000)
    const offset = clampInt(offsetParam, 0, 0, 1_000_000)
    query = query.range(offset, offset + limit - 1)

    const { data, error } = await query
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data ?? [])
  } catch (error) {
    logger.error("api/incidents", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
