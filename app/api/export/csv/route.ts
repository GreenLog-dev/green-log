import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { getDisplayLocation } from "@/lib/incident-utils"
import { logger } from "@/lib/logger"

const translatePriority = (p: string) =>
  p === "Critical" ? "Critique" : p === "High" ? "Haute" : p === "Medium" ? "Moyenne" : p === "Low" ? "Basse" : p

const translateStatus = (s: string) => {
  const n = (s || "").toString().toUpperCase()
  if (n === "OPEN") return "Ouvert"
  if (n === "IN_PROGRESS") return "En cours"
  if (n === "WAITING_PARTS") return "En attente de pièces"
  if (n === "RESOLVED") return "Résolu"
  if (n === "ARCHIVED") return "Archivé"
  return s
}

export async function POST(request: NextRequest) {
  try {
    const body = await request.json()
    const ctxResult = await getApiUserContext()
    if ("error" in ctxResult) return ctxResult.error
    const { user } = ctxResult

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
      return NextResponse.json({ error: "Aucun club trouvé" }, { status: 404 })
    }
    const {
      startDate,
      endDate,
      courseId,
      poleIds,
      categoryIds,
      locationIds,
      priorityIds,
      includeOpen,
      includeResolved,
      includeArchived = false,
      urgentOnly,
      includeNotes,
      generatedBy,
    } = body

    const supabase = await createClient()

    // Récupérer les incidents
    let query = supabase
      .from("incidents")
      .select("*, courses(name)")
      .eq("club_id", clubId)
      .gte("created_at", startDate)
      .lte("created_at", endDate)
      .order("created_at", { ascending: false })

    // Gérer le multi-parcours (optionnel)
    if (courseId && courseId !== "all") {
      const courseIds = courseId.includes(",") ? courseId.split(",") : [courseId]
      if (courseIds.length === 1) {
        query = query.eq("course_id", courseIds[0])
      } else {
        query = query.in("course_id", courseIds)
      }
    }
    if (poleIds?.length) query = query.in("pole_id", poleIds)
    if (categoryIds?.length) query = query.in("category_id", categoryIds)
    if (locationIds?.length) query = query.in("location_id", locationIds)
    if (priorityIds?.length) query = query.in("priority", priorityIds)

    const { data: incidents, error } = await query

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 })
    }

    // Filtrer selon les critères
    let filteredIncidents = incidents || []
    
    if (urgentOnly) {
      filteredIncidents = filteredIncidents.filter(
        (inc: any) => inc.priority === "Critical" || inc.priority === "High"
      )
    } else {
      const statusFilter: string[] = []
      if (includeOpen) statusFilter.push("OPEN", "IN_PROGRESS", "WAITING_PARTS", "NEW")
      if (includeResolved) statusFilter.push("RESOLVED")
      if (includeArchived) statusFilter.push("ARCHIVED")
      
      if (statusFilter.length > 0) {
        filteredIncidents = filteredIncidents.filter((inc: any) =>
          statusFilter.includes((inc.status || "").toString().toUpperCase())
        )
      }
    }

    // Charger les locations pour getDisplayLocation
    const { data: locationsData } = await supabase
      .from("locations")
      .select("id, name")
      .eq("club_id", clubId)
    const locationsMap: Record<string, string> = {}
    locationsData?.forEach((loc: { id: string; name: string }) => {
      if (loc.id && loc.name) locationsMap[loc.id] = loc.name
    })

    // Générer le CSV
    const headers = [
      "Ticket",
      "Date",
      "Parcours",
      "Trou",
      "Catégorie",
      "Priorité",
      "Statut",
      "Description",
      "Signalé par",
      "Photo",
      ...(generatedBy ? ["Généré par"] : []),
      ...(includeNotes ? ["Note interne"] : []),
    ]

    const csvRows = [
      headers.join(";"),
      ...filteredIncidents.map((inc: any) => {
        const row = [
          inc.ticket_code || inc.id?.slice(0, 8) || "",
          new Date(inc.created_at).toLocaleDateString("fr-FR"),
          inc.courses?.name || "N/A",
          getDisplayLocation(inc, locationsMap),
          inc.category || "",
          translatePriority(inc.priority),
          translateStatus(inc.status),
          `"${(inc.description || "").replace(/"/g, '""')}"`,
          inc.reported_by || "",
          inc.photo_url || "",
          ...(generatedBy ? [String(generatedBy)] : []),
          ...(includeNotes ? [`"${(inc.internal_note || "").replace(/"/g, '""')}"`] : []),
        ]
        return row.join(";")
      }),
    ]

    const csvContent = csvRows.join("\n")
    const csvBuffer = Buffer.from(csvContent, "utf-8")

    return new NextResponse(csvBuffer, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="Export_GreenLog_${new Date().toISOString().split("T")[0]}.csv"`,
      },
    })
  } catch (error: any) {
    logger.error("api/export/csv", error)
    return NextResponse.json({ error: error.message || "Erreur lors de la génération du CSV" }, { status: 500 })
  }
}

