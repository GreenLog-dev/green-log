import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { getDisplayLocation } from "@/lib/incident-utils"
import { logger } from "@/lib/logger"
import * as XLSX from "xlsx"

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
      includePhotos = true,
      includeNotes,
      clubName,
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

    // Préparer les données pour Excel
    const escapeExcelString = (s: string) => String(s || "").replace(/"/g, '""')

    const headers = [
      "Ticket",
      "Date",
      "Heure",
      "Pôle",
      "Parcours",
      "Lieu / Trou",
      "Catégorie",
      "Priorité",
      "Statut",
      "Message",
      ...(includePhotos ? ["Photo"] : []),
      ...(includeNotes ? ["Note Interne"] : []),
    ]

    const rows = filteredIncidents.map((inc: any) => {
      const date = new Date(inc.created_at)
      const row: any[] = [
        inc.ticket_code || inc.id?.slice(0, 8) || "",
        date.toLocaleDateString("fr-FR"),
        date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" }),
        inc.pole || "",
        inc.courses?.name || "N/A",
        getDisplayLocation(inc, locationsMap),
        inc.category || "",
        translatePriority(inc.priority),
        translateStatus(inc.status),
        inc.description || "",
      ]

      if (includePhotos) {
        const url = inc.photo_url ? String(inc.photo_url) : ""
        if (url) {
          const u = escapeExcelString(url)
          row.push({ f: `HYPERLINK("${u}","Ouvrir la photo")` })
        } else {
          row.push("")
        }
      }
      if (includeNotes) {
        row.push(inc.internal_note || "")
      }
      return row
    })

    // Créer le workbook
    const workbook = XLSX.utils.book_new()

    // Feuille Synthèse (simple, utile)
    const total = filteredIncidents.length
    const count = (pred: (x: any) => boolean) => filteredIncidents.filter(pred).length
    const summary = [
      ["Club", clubName || "GreenLog"],
      ["Période", `${new Date(startDate).toLocaleDateString("fr-FR")} – ${new Date(endDate).toLocaleDateString("fr-FR")}`],
      ["Total incidents", total],
      ["Actifs", count((i) => !["RESOLVED", "ARCHIVED"].includes((i.status || "").toString().toUpperCase()))],
      ["Résolus", count((i) => (i.status || "").toString().toUpperCase() === "RESOLVED")],
      ["Archivés", count((i) => (i.status || "").toString().toUpperCase() === "ARCHIVED")],
      ["Critiques", count((i) => i.priority === "Critical")],
      ["Haute", count((i) => i.priority === "High")],
      ["Moyenne", count((i) => i.priority === "Medium")],
      ["Basse", count((i) => i.priority === "Low")],
    ]
    const wsSummary = XLSX.utils.aoa_to_sheet([
      ["Synthèse", ""],
      ...summary,
      ...(generatedBy ? [["Généré par", String(generatedBy)]] : []),
    ])
    wsSummary["!cols"] = [{ wch: 20 }, { wch: 60 }]
    XLSX.utils.book_append_sheet(workbook, wsSummary, "Synthèse")
    
    // Créer la feuille avec les données
    const worksheetData = [headers, ...rows]
    const worksheet = XLSX.utils.aoa_to_sheet(worksheetData)

    // Styliser l'en-tête (ligne 1)
    worksheet["!rows"] = [{ hpt: 20 }]
    if (includePhotos) {
      // Un peu plus d'air pour la lecture (même si la photo est un lien)
      worksheet["!rows"] = [
        { hpt: 20 },
        ...Array.from({ length: Math.max(0, rows.length) }, () => ({ hpt: 18 })),
      ]
    }

    // Filtres + freeze header
    const lastCol = XLSX.utils.encode_col(headers.length - 1)
    worksheet["!autofilter"] = { ref: `A1:${lastCol}1` }
    ;(worksheet as any)["!freeze"] = { xSplit: 0, ySplit: 1, topLeftCell: "A2", activePane: "bottomLeft", state: "frozen" }

    // Définir les largeurs de colonnes
    const colWidths = [
      { wch: 14 }, // Ticket
      { wch: 12 }, // Date
      { wch: 8 },  // Heure
      { wch: 14 }, // Pôle
      { wch: 15 }, // Parcours
      { wch: 18 }, // Lieu / Trou
      { wch: 12 }, // Catégorie
      { wch: 10 }, // Priorité
      { wch: 10 }, // Statut
      { wch: 40 }, // Message
    ]
    if (includePhotos) {
      colWidths.push({ wch: 18 }) // Photo (lien)
    }
    if (includeNotes) {
      colWidths.push({ wch: 40 }) // Note Interne
    }
    worksheet["!cols"] = colWidths

    // Ajouter la feuille au workbook
    XLSX.utils.book_append_sheet(workbook, worksheet, "Incidents")

    // Ouvrir directement sur "Incidents" (sinon on a l'impression d'un export "vide")
    ;(workbook as any).Workbook = (workbook as any).Workbook || {}
    ;(workbook as any).Workbook.Views = [{ activeTab: 1 }]

    // Générer le buffer Excel
    const excelBuffer = XLSX.write(workbook, { type: "buffer", bookType: "xlsx" })

    // Nom du fichier
    const fileName = `Rapport_GreenLog_${(clubName || "GreenLog").replace(/\s+/g, "_")}_${new Date().toISOString().split("T")[0]}.xlsx`

    return new NextResponse(excelBuffer, {
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${fileName}"`,
      },
    })
  } catch (error: any) {
    logger.error("api/export/excel", error)
    return NextResponse.json({ error: error.message || "Erreur lors de la génération du fichier Excel" }, { status: 500 })
  }
}

