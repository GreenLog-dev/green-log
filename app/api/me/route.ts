import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { logger } from "@/lib/logger"

/**
 * Retourne le contexte complet de l'utilisateur connecté.
 * Super-admin peut passer ?golf_id=xxx pour "consulter comme" ce golf.
 */
export async function GET(request: Request) {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error

    const { user } = ctxResult
    const admin = createAdminClient()
    const { searchParams } = new URL(request.url)
    const golfIdParam = searchParams.get("golf_id")

    if (user.role === "super-admin") {
      const { data: golfs } = await admin.from("golfs").select("id, name, slug").order("created_at")
      const list = golfs ?? []

      let defaultGolfId: string | null = null
      let defaultClubId: string | null = null
      let golfName: string | null = null

      if (golfIdParam && list.some((g) => g.id === golfIdParam)) {
        defaultGolfId = golfIdParam
        const golf = list.find((g) => g.id === golfIdParam)
        golfName = golf?.name ?? null
        const { data: clubs } = await admin
          .from("clubs")
          .select("id")
          .eq("golf_id", golfIdParam)
          .limit(1)
        defaultClubId = clubs?.[0]?.id ?? null
      } else if (list.length > 0) {
        defaultGolfId = list[0].id
        golfName = list[0].name
        const { data: clubs } = await admin
          .from("clubs")
          .select("id")
          .eq("golf_id", list[0].id)
          .limit(1)
        defaultClubId = clubs?.[0]?.id ?? null
      }

      const { data: profile } = await admin.from("profiles").select("display_name").eq("id", user.userId).single()

      return NextResponse.json({
        role: "super-admin",
        golfId: defaultGolfId,
        golfName,
        displayName: profile?.display_name ?? null,
        golfs: list,
        clubs: [], // chargé selon le golf sélectionné
        defaultClubId,
        defaultGolfId,
      })
    }

    if (user.role === "manager" && user.golfId) {
      const { data: profile } = await admin
        .from("profiles")
        .select("display_name")
        .eq("id", user.userId)
        .single()

      const { data: golf } = await admin
        .from("golfs")
        .select("id, name, slug")
        .eq("id", user.golfId)
        .single()

      const { data: clubs } = await admin
        .from("clubs")
        .select("id, nom, golf_id")
        .eq("golf_id", user.golfId)
        .order("created_at")

      const defaultClub = clubs?.[0] ?? null

      return NextResponse.json({
        role: "manager",
        golfId: user.golfId,
        golfName: golf?.name ?? null,
        displayName: profile?.display_name ?? null,
        golfs: golf ? [golf] : [],
        clubs: clubs ?? [],
        defaultClubId: defaultClub?.id ?? null,
        defaultGolfId: user.golfId,
      })
    }

    return NextResponse.json(
      { error: "Profil incomplet" },
      { status: 403 }
    )
  } catch (error) {
    logger.error("api/me", error)
    return NextResponse.json({ error: "Erreur serveur" }, { status: 500 })
  }
}
