import { NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"

const priorities = ["Low", "Medium", "High", "Critical"]

export async function POST(request: Request) {
  try {
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error
    const { user } = ctxResult

    const body = await request.json().catch(() => ({} as any))

    const admin = createAdminClient()
    let clubId: string | null = null
    if (user.role === "manager" && user.golfId) {
      const { data: clubs } = await admin.from("clubs").select("id").eq("golf_id", user.golfId).limit(1)
      clubId = clubs?.[0]?.id ?? null
    } else {
      clubId = body?.clubId ?? null
      if (!clubId) {
        const { data: clubs } = await admin.from("clubs").select("id").limit(1)
        clubId = clubs?.[0]?.id ?? null
      }
    }
    if (!clubId) {
      return NextResponse.json({ error: "Club non trouvé" }, { status: 404 })
    }

    // Golf id (utile pour l'insert incidents)
    let golfId: string | null = user.role === "manager" ? user.golfId ?? null : null
    if (!golfId) {
      const { data: club } = await admin
        .from("clubs")
        .select("golf_id")
        .eq("id", clubId)
        .maybeSingle()
      golfId = (club as any)?.golf_id ?? null
    }
    if (!golfId) {
      return NextResponse.json({ error: "Golf non trouvé" }, { status: 404 })
    }

    // Récupérer les catégories du club (dynamique)
    const { data: catData } = await admin
      .from("categories")
      .select("name")
      .eq("club_id", clubId)
      .eq("is_active", true)
    const categories = (catData ?? []).map((c) => c.name)
    const categoryNames = categories.length > 0 ? categories : ["Autre"]

    // Récupérer le parcours pour obtenir le nombre de trous
    const courseId = body.course_id
    const { data: course } = await admin
      .from("courses")
      .select("hole_count")
      .eq("id", courseId)
      .single()

    if (!course) {
      return NextResponse.json({ error: "Course not found" }, { status: 404 })
    }

    // Générer un incident
    const holeNumber = body.hole_number || Math.floor(Math.random() * course.hole_count) + 1
    const category = body.category || categoryNames[Math.floor(Math.random() * categoryNames.length)]
    const priority = body.priority || priorities[Math.floor(Math.random() * priorities.length)]

    const loop = holeNumber <= Math.ceil(course.hole_count / 2) ? "Aller" : "Retour"

    const { data, error } = await admin
      .from("incidents")
      .insert({
        club_id: clubId,
        golf_id: golfId,
        course_id: courseId,
        hole_number: holeNumber,
        loop,
        category,
        description: body.description || `Incident simulé - ${category} sur le trou ${holeNumber}`,
        priority,
        status: "OPEN",
        reported_by: "+33612345678",
        pole: "SPORTIF",
        location: `Trou ${holeNumber}`,
      })
      .select()
      .single()

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    return NextResponse.json(data)
  } catch (error) {
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 }
    )
  }
}

