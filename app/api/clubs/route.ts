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
    const clubIdParam = searchParams.get("id")
    const golfIdParam = searchParams.get("golf_id")

    if (user.role === "manager") {
      if (!user.golfId) {
        return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
      }
      const { data: clubs, error } = await admin
        .from("clubs")
        .select("*")
        .eq("golf_id", user.golfId)
        .order("created_at")

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      const list = clubs ?? []

      const club = clubIdParam
        ? list.find((c) => c.id === clubIdParam)
        : list[0]

      if (!club) {
        return NextResponse.json({ error: "Club non trouvé" }, { status: 404 })
      }
      return NextResponse.json(club)
    }

    if (user.role === "super-admin") {
      let clubsQuery = admin.from("clubs").select("*").order("created_at")
      if (golfIdParam) {
        clubsQuery = clubsQuery.eq("golf_id", golfIdParam)
      }
      const { data: clubs, error } = await clubsQuery

      if (error) return NextResponse.json({ error: error.message }, { status: 500 })
      const list = clubs ?? []

      const club = clubIdParam
        ? list.find((c) => c.id === clubIdParam)
        : list[0]

      if (!club) {
        return NextResponse.json({ error: "Aucun club en base" }, { status: 404 })
      }
      return NextResponse.json(club)
    }

    return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
  } catch (error) {
    logger.error("api/clubs", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}

export async function PATCH(request: Request) {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error

    const { user } = ctxResult
    const admin = createAdminClient()
    const body = await request.json()
    const clubId = body?.id

    if (!clubId) {
      return NextResponse.json({ error: "id requis" }, { status: 400 })
    }

    if (user.role === "manager" && user.golfId) {
      const { data: existing } = await admin
        .from("clubs")
        .select("id")
        .eq("id", clubId)
        .eq("golf_id", user.golfId)
        .single()

      if (!existing) {
        return NextResponse.json({ error: "Club non trouvé" }, { status: 404 })
      }
    }

    const updateData: Record<string, unknown> = {}
    if (body.nom !== undefined) updateData.nom = body.nom
    if (body.logo !== undefined) updateData.logo = body.logo
    if (body.primary_color !== undefined) updateData.primary_color = body.primary_color
    if (user.role === "super-admin") {
      if (body.adresse !== undefined) updateData.adresse = body.adresse
      if (body.whatsapp_number !== undefined) updateData.whatsapp_number = body.whatsapp_number
      if (body.api_key !== undefined) updateData.api_key = body.api_key
      if (body.latitude !== undefined) updateData.latitude = body.latitude
      if (body.longitude !== undefined) updateData.longitude = body.longitude
    }

    let query = admin.from("clubs").update(updateData).eq("id", clubId)
    if (user.role === "manager" && user.golfId) {
      query = query.eq("golf_id", user.golfId)
    }

    const { data, error } = await query.select().single()
    if (error) return NextResponse.json({ error: error.message }, { status: 500 })
    return NextResponse.json(data)
  } catch (error) {
    logger.error("api/clubs", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
