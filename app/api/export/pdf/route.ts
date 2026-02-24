import { NextRequest, NextResponse } from "next/server"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"
import { getDisplayLocation } from "@/lib/incident-utils"
import { logger } from "@/lib/logger"
import jsPDF from "jspdf"
import autoTable from "jspdf-autotable"
import sharp from "sharp"

// Traductions des priorités
const priorityLabels: Record<string, string> = {
  high: "Haute",
  medium: "Moyenne",
  low: "Basse",
  critical: "Critique",
  High: "Haute",
  Medium: "Moyenne",
  Low: "Basse",
  Critical: "Critique",
}

// Traductions des statuts (Résolu / Non résolu uniquement)
const statusLabels: Record<string, string> = {
  OPEN: "Non résolu",
  IN_PROGRESS: "Non résolu",
  WAITING_PARTS: "En attente",
  RESOLVED: "Résolu",
}

// Couleurs des priorités (RVB pour jsPDF)
const priorityColors: Record<string, [number, number, number]> = {
  high: [220, 38, 38], // Rouge pour Haute
  medium: [249, 115, 22], // Orange pour Moyenne
  low: [107, 114, 128], // Gris pour Basse
  critical: [220, 38, 38], // Rouge pour Critique
  High: [220, 38, 38],
  Medium: [249, 115, 22],
  Low: [107, 114, 128],
  Critical: [220, 38, 38],
}

// Fonction pour traduire la priorité
function translatePriority(priority: string): string {
  return priorityLabels[priority] || priority
}

// Fonction pour traduire le statut (simplification : Résolu / Non résolu)
function translateStatus(status: string): string {
  const normalized = (status || "").toUpperCase()
  if (normalized === "RESOLVED") return "Résolu"
  if (normalized === "WAITING_PARTS") return "En attente"
  if (normalized === "IN_PROGRESS") return "En cours"
  if (normalized === "ARCHIVED") return "Archivé"
  return "Non résolu"
}

// Fonction pour obtenir la couleur de la priorité
function getPriorityColor(priority: string): [number, number, number] {
  return priorityColors[priority] || [107, 114, 128] // Gris par défaut
}

// Fonction pour obtenir la couleur du badge de statut
function getStatusColor(status: string): [number, number, number] {
  const normalized = (status || "").toUpperCase()
  if (normalized === "RESOLVED") {
    return [16, 185, 129] // Vert pour résolu
  }
  if (normalized === "ARCHIVED") return [100, 116, 139] // Slate
  if (normalized === "IN_PROGRESS" || normalized === "WAITING_PARTS") return [245, 158, 11] // Amber
  return [148, 163, 184] // Gris (ouvert)
}

// Fonction pour ajouter le header sur chaque page
function hexToRgb(hex: string): [number, number, number] | null {
  const sanitized = (hex || "").trim().replace("#", "")
  if (!/^[0-9a-f]{6}$/i.test(sanitized)) return null
  const n = parseInt(sanitized, 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

function addHeader(doc: jsPDF, clubName: string, pageWidth: number, brandRgb?: [number, number, number], logoBase64?: string) {
  // Header avec fond
  const rgb = brandRgb ?? [6, 78, 59]
  doc.setFillColor(rgb[0], rgb[1], rgb[2])
  doc.rect(0, 0, pageWidth, 25, "F")
  
  // Logo à gauche
  doc.setTextColor(255, 255, 255)
  if (logoBase64) {
    try {
      doc.addImage(logoBase64, "JPEG", 18, 5, 14, 14)
    } catch {
      // ignore
    }
  } else {
    doc.setFontSize(12)
    doc.setFont("helvetica", "bold")
    doc.text("GreenLog", 20, 16)
  }
  
  // Nom du Golf au centre
  doc.setFontSize(10)
  doc.setFont("helvetica", "normal")
  doc.text(clubName || "Golf Club", pageWidth / 2, 16, { align: "center" })
  
  // RAPPORT D'INTERVENTION à droite
  doc.setFontSize(9)
  doc.setFont("helvetica", "bold")
  doc.text("RAPPORT D'INTERVENTION", pageWidth - 20, 16, { align: "right" })
}

// Fonction pour ajouter le footer sur chaque page
function addFooter(
  doc: jsPDF,
  pageWidth: number,
  pageHeight: number,
  currentPage: number,
  totalPages: number,
  generatedBy?: string,
  logoBase64?: string
) {
  const footerY = pageHeight - 15
  
  // Ligne de séparation
  doc.setDrawColor(200, 200, 200)
  doc.setLineWidth(0.3)
  doc.line(20, footerY - 5, pageWidth - 20, footerY - 5)
  
  // Numérotation des pages
  doc.setTextColor(100, 100, 100)
  doc.setFontSize(8)
  doc.setFont("helvetica", "normal")
  doc.text(`Page ${currentPage} sur ${totalPages}`, pageWidth / 2, footerY, { align: "center" })
  
  // Date d'exportation
  const exportDate = new Date().toLocaleDateString("fr-FR", { 
    day: "2-digit", 
    month: "long", 
    year: "numeric" 
  })
  const who = generatedBy ? ` par ${generatedBy}` : ""
  const rightMargin = 20
  const logoSize = 9
  const logoGap = 4
  let rightTextX = pageWidth - rightMargin

  // Logo du golf en bas à droite, texte à sa gauche
  if (logoBase64) {
    try {
      const logoX = pageWidth - rightMargin - logoSize
      const logoY = footerY - 8.5
      doc.addImage(logoBase64, "JPEG", logoX, logoY, logoSize, logoSize)
      rightTextX = logoX - logoGap
    } catch {
      // ignore
    }
  }

  doc.text(`Exporté le ${exportDate}${who}`, rightTextX, footerY, { align: "right" })
}

// Fonction pour dessiner un badge de couleur
function drawBadge(
  doc: jsPDF, 
  x: number, 
  y: number, 
  text: string, 
  color: [number, number, number], 
  width: number = 40,
  height: number = 8
) {
  // Fond du badge avec coins arrondis (approximation)
  doc.setFillColor(color[0], color[1], color[2])
  doc.setDrawColor(color[0], color[1], color[2])
  doc.roundedRect(x, y, width, height, 2, 2, "F")
  
  // Texte blanc au centre
  doc.setTextColor(255, 255, 255)
  doc.setFontSize(7)
  doc.setFont("helvetica", "bold")
  const textWidth = doc.getTextWidth(text)
  doc.text(text, x + width / 2, y + height / 2 + 2, { align: "center" })
  
  return { width, height }
}

// Fonction pour charger et convertir une image en Base64 redimensionnée
async function loadAndResizeImage(url: string, maxW = 300, maxH = 300): Promise<string> {
  try {
    // Télécharger l'image
    const response = await fetch(url)
    if (!response.ok) {
      throw new Error(`Failed to fetch image: ${response.statusText}`)
    }

    const arrayBuffer = await response.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    // Redimensionner en gardant les proportions (fit inside)
    const resizedBuffer = await sharp(buffer)
      .resize(maxW, maxH, {
        fit: 'inside',
        withoutEnlargement: true,
      })
      .jpeg({ quality: 85 })
      .toBuffer()

    // Convertir en Base64
    const base64 = resizedBuffer.toString('base64')
    return `data:image/jpeg;base64,${base64}`
  } catch (error) {
    logger.error("api/export/pdf", error)
    // Retourner une image placeholder si l'image ne peut pas être chargée
    return ""
  }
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

    // Branding club (logo + couleur)
    const { data: clubBrand } = await admin
      .from("clubs")
      .select("nom, logo, primary_color")
      .eq("id", clubId)
      .maybeSingle()
    const brandRgb = clubBrand?.primary_color ? hexToRgb(String(clubBrand.primary_color)) ?? undefined : undefined
    const logoUrl = clubBrand?.logo ? String(clubBrand.logo) : null
    const logoBase64 = logoUrl ? await loadAndResizeImage(logoUrl, 200, 200) : undefined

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
      urgentOnly,
      includePhotos,
      includeNotes,
      includeArchived = false,
      clubName,
      reportType = "detailed",
      generatedBy,
    } = body

    // Nom du manager (si non fourni)
    let generatedByName: string | undefined = generatedBy ? String(generatedBy) : undefined
    if (!generatedByName && user?.userId) {
      const { data: profile } = await admin
        .from("profiles")
        .select("display_name, email")
        .eq("id", user.userId)
        .maybeSingle()
      generatedByName =
        (profile?.display_name as string | null) ||
        (profile?.email ? String(profile.email).split("@")[0] : undefined)
    }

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
      // Inclure tous les statuts non résolus dans "Open"
      if (includeOpen) statusFilter.push("OPEN", "IN_PROGRESS", "WAITING_PARTS", "NEW")
      if (includeResolved) statusFilter.push("RESOLVED")
      if (includeArchived) statusFilter.push("ARCHIVED")
      
      if (statusFilter.length > 0) {
        filteredIncidents = filteredIncidents.filter((inc: any) =>
          statusFilter.includes((inc.status || "").toString().toUpperCase())
        )
      }
    }

    // Charger les locations pour le club (pour getDisplayLocation)
    const { data: locationsData } = await supabase
      .from("locations")
      .select("id, name")
      .eq("club_id", clubId)
    const locationsMap: Record<string, string> = {}
    locationsData?.forEach((loc: { id: string; name: string }) => {
      if (loc.id && loc.name) locationsMap[loc.id] = loc.name
    })

    // Charger toutes les images en Base64 avant de générer le PDF
    const imagesMap = new Map<string, string>()
    if (includePhotos && reportType === "detailed") {
      const incidentsWithPhotos = filteredIncidents.filter((inc: any) => inc.photo_url)
      
      // Charger toutes les images en parallèle
      await Promise.all(
        incidentsWithPhotos.map(async (inc: any) => {
          try {
            const base64Image = await loadAndResizeImage(inc.photo_url)
            if (base64Image) {
              imagesMap.set(inc.id, base64Image)
            }
          } catch (error) {
            logger.error("export/pdf load-image", error)
          }
        })
      )
    }

    // Créer le PDF
    const doc = new jsPDF()
    const pageWidth = doc.internal.pageSize.getWidth()
    const pageHeight = doc.internal.pageSize.getHeight()

    // Récupérer les parcours pour les graphiques
    const { data: coursesData } = await supabase
      .from("courses")
      .select("id, name")
      .eq("club_id", clubId)

    // Compter les pages totales (approximation)
    let totalPages = 3 // Page de garde + Synthèse + au moins 1 page incidents
    const incidentsPerPage = 2 // Environ 2 incidents par page avec photos
    if (reportType === "detailed") {
      totalPages += Math.ceil(filteredIncidents.length / incidentsPerPage)
    }

    // ========== PAGE 1: PAGE DE GARDE AVEC GRAPHIQUES EN GRAND FORMAT ==========
    // Header
    addHeader(doc, clubName || clubBrand?.nom || "Golf Club", pageWidth, brandRgb, logoBase64)
    
    // Titre principal
    doc.setFillColor(248, 250, 252)
    doc.rect(0, 25, pageWidth, 50, "F")
    
    doc.setTextColor(6, 78, 59)
    doc.setFontSize(28)
    doc.setFont("helvetica", "bold")
    doc.text("Rapport d'Intervention", pageWidth / 2, 45, { align: "center" })
    
    doc.setFontSize(12)
    doc.setFont("helvetica", "normal")
    doc.setTextColor(100, 100, 100)
    const dateRange = `${new Date(startDate).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })} - ${new Date(endDate).toLocaleDateString("fr-FR", { day: "2-digit", month: "long", year: "numeric" })}`
    doc.text(`Période: ${dateRange}`, pageWidth / 2, 58, { align: "center" })

    let graphY = 85

    // 1. Répartition par Type - GRAND FORMAT
    doc.setFontSize(16)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(30, 41, 59)
    doc.text("Répartition par Type d'Incident", pageWidth / 2, graphY, { align: "center" })
    graphY += 10

    const categoryCounts: Record<string, number> = {}
    filteredIncidents.forEach((inc: any) => {
      categoryCounts[inc.category] = (categoryCounts[inc.category] || 0) + 1
    })
    
    const totalCategory = Object.values(categoryCounts).reduce((a, b) => a + b, 0)
    const categoryTableData = Object.entries(categoryCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => [
        name,
        count.toString(),
        `${((count / totalCategory) * 100).toFixed(1)}%`
      ])

    autoTable(doc, {
      startY: graphY,
      head: [["Type d'incident", "Nombre", "Pourcentage"]],
      body: categoryTableData,
      theme: "striped",
      headStyles: { 
        fillColor: [6, 78, 59],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      styles: {
        fontSize: 12,
      },
      columnStyles: {
        0: { cellWidth: pageWidth * 0.4 },
        1: { cellWidth: pageWidth * 0.25, halign: "center" },
        2: { cellWidth: pageWidth * 0.25, halign: "center" },
      },
    })

    graphY = (doc as any).lastAutoTable.finalY + 20

    // 2. Charge par Parcours - GRAND FORMAT
    doc.setFontSize(16)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(30, 41, 59)
    doc.text("Charge par Parcours", pageWidth / 2, graphY, { align: "center" })
    graphY += 10

    const courseCounts: Record<string, number> = {}
    filteredIncidents.forEach((inc: any) => {
      const courseName = inc.courses?.name || "Inconnu"
      courseCounts[courseName] = (courseCounts[courseName] || 0) + 1
    })

    const courseTableData = Object.entries(courseCounts)
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => [name, count.toString()])

    autoTable(doc, {
      startY: graphY,
      head: [["Parcours", "Nombre d'incidents"]],
      body: courseTableData,
      theme: "striped",
      headStyles: { 
        fillColor: [6, 78, 59],
        textColor: [255, 255, 255],
        fontStyle: "bold",
      },
      styles: {
        fontSize: 12,
      },
      columnStyles: {
        0: { cellWidth: pageWidth * 0.5 },
        1: { cellWidth: pageWidth * 0.4, halign: "center" },
      },
    })

    graphY = (doc as any).lastAutoTable.finalY + 20

    // 3. Activité sur 30 derniers jours - GRAND FORMAT
    doc.setFontSize(16)
    doc.setFont("helvetica", "bold")
    doc.setTextColor(30, 41, 59)
    doc.text("Activité des 30 derniers jours", pageWidth / 2, graphY, { align: "center" })
    graphY += 10

    const today = new Date()
    const thirtyDaysAgo = new Date()
    thirtyDaysAgo.setDate(today.getDate() - 30)
    
    const activityCounts: Record<string, number> = {}
    filteredIncidents.forEach((inc: any) => {
      const incDate = new Date(inc.created_at).toISOString().split("T")[0]
      if (incDate >= thirtyDaysAgo.toISOString().split("T")[0]) {
        activityCounts[incDate] = (activityCounts[incDate] || 0) + 1
      }
    })

    // Grouper par semaine pour plus de lisibilité
    const weeklyData: Record<string, number> = {}
    Object.entries(activityCounts).forEach(([date, count]) => {
      const d = new Date(date)
      const weekStart = new Date(d)
      weekStart.setDate(d.getDate() - d.getDay())
      const weekKey = `Semaine du ${weekStart.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" })}`
      weeklyData[weekKey] = (weeklyData[weekKey] || 0) + count
    })

    const activityTableData = Object.entries(weeklyData)
      .sort((a, b) => {
        const dateA = new Date(a[0].replace("Semaine du ", "").split("/").reverse().join("-"))
        const dateB = new Date(b[0].replace("Semaine du ", "").split("/").reverse().join("-"))
        return dateA.getTime() - dateB.getTime()
      })
      .map(([week, count]) => [week, count.toString()])

    if (activityTableData.length > 0) {
      autoTable(doc, {
        startY: graphY,
        head: [["Période", "Nombre de signalements"]],
        body: activityTableData,
        theme: "striped",
        headStyles: { 
          fillColor: [6, 78, 59],
          textColor: [255, 255, 255],
          fontStyle: "bold",
        },
        styles: {
          fontSize: 12,
        },
        columnStyles: {
          0: { cellWidth: pageWidth * 0.5 },
          1: { cellWidth: pageWidth * 0.4, halign: "center" },
        },
      })
    }

    // Footer page 1
    addFooter(doc, pageWidth, pageHeight, 1, totalPages, generatedByName, logoBase64)

    // Grouper par parcours si multi-parcours
    const courseIds = courseId && courseId !== "all" && courseId.includes(",") 
      ? courseId.split(",") 
      : courseId && courseId !== "all" 
        ? [courseId] 
        : null
    
    // ========== PAGE 2+: FICHES INCIDENTS PROFESSIONNELLES ==========
    if (reportType === "detailed") {
      let currentPage = 2
      
      // Fonction pour dessiner une fiche incident
      const drawIncidentCard = (inc: any, y: number): number => {
        const cardX = 20
        const cardW = pageWidth - 40
        const pad = 10
        const cardHeight = 92
        const mediaSize = 56
        const mediaX = cardX + pad
        const mediaY = y + 18
        const rightX = mediaX + mediaSize + 12
        const rightW = cardX + cardW - pad - rightX
        const locationLabel = getDisplayLocation(inc, locationsMap)
        const ticket = inc.ticket_code || (inc.id ? `INC-${String(inc.id).slice(0, 8).toUpperCase()}` : "INCIDENT")
        
        // Fond de la carte avec bordure subtile
        doc.setDrawColor(226, 232, 240)
        doc.setFillColor(255, 255, 255)
        doc.setLineWidth(0.4)
        doc.roundedRect(cardX, y, cardW, cardHeight, 3, 3, "FD")

        // Bandeau haut (style moderne)
        doc.setFillColor(248, 250, 252)
        doc.roundedRect(cardX, y, cardW, 22, 3, 3, "F")

        // Image à gauche (format 4:3 avec coins arrondis)
        const imageBase64 = imagesMap.get(inc.id)
        if (imageBase64 && includePhotos) {
          try {
            doc.setFillColor(241, 245, 249)
            doc.roundedRect(mediaX, mediaY, mediaSize, mediaSize, 4, 4, "F")
            doc.addImage(imageBase64, "JPEG", mediaX + 2, mediaY + 2, mediaSize - 4, mediaSize - 4)
          } catch (error) {
            // Placeholder si erreur
            doc.setFillColor(241, 245, 249)
            doc.roundedRect(mediaX, mediaY, mediaSize, mediaSize, 4, 4, "F")
            doc.setTextColor(148, 163, 184)
            doc.setFontSize(8)
            doc.setFont("helvetica", "normal")
            doc.text("Photo", mediaX + mediaSize / 2, mediaY + mediaSize / 2, { align: "center" })
          }
        } else if (includePhotos) {
          // Cadre vide
          doc.setFillColor(241, 245, 249)
          doc.roundedRect(mediaX, mediaY, mediaSize, mediaSize, 4, 4, "F")
          doc.setDrawColor(203, 213, 225)
          doc.setLineWidth(0.5)
          doc.roundedRect(mediaX, mediaY, mediaSize, mediaSize, 4, 4, "D")
          doc.setTextColor(148, 163, 184)
          doc.setFontSize(8)
          doc.setFont("helvetica", "normal")
          doc.text("Aucune photo", mediaX + mediaSize / 2, mediaY + mediaSize / 2, { align: "center" })
        }

        // Header: ticket + date
        const dateTime = new Date(inc.created_at)
        const dateStr = dateTime.toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit", year: "numeric" })
        const timeStr = dateTime.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })

        doc.setTextColor(15, 23, 42)
        doc.setFontSize(10)
        doc.setFont("helvetica", "bold")
        doc.text(ticket, rightX, y + 14)

        doc.setTextColor(100, 116, 139)
        doc.setFontSize(8)
        doc.setFont("helvetica", "normal")
        doc.text(`${dateStr} • ${timeStr}`, cardX + cardW - pad, y + 14, { align: "right" })

        // Badges (alignés à droite)
        const priorityText = translatePriority(inc.priority)
        const priorityColor = getPriorityColor(inc.priority)
        const statusText = translateStatus(inc.status)
        const statusColor = getStatusColor(inc.status)

        doc.setFontSize(7)
        const pW = Math.min(60, Math.max(32, doc.getTextWidth(priorityText) + 10))
        const sW = Math.min(70, Math.max(32, doc.getTextWidth(statusText) + 10))
        const badgesY = y + 6
        const rightEdge = cardX + cardW - pad
        drawBadge(doc, rightEdge - sW, badgesY, statusText, statusColor, sW, 6)
        drawBadge(doc, rightEdge - sW - 4 - pW, badgesY, priorityText, priorityColor, pW, 6)

        // Lieu / trou (ligne forte)
        doc.setTextColor(30, 41, 59)
        doc.setFontSize(12)
        doc.setFont("helvetica", "bold")
        const locLines = doc.splitTextToSize(locationLabel || "—", rightW)
        doc.text((locLines[0] as string) || "—", rightX, y + 38)

        // Parcours + catégorie (ligne secondaire)
        doc.setTextColor(71, 85, 105)
        doc.setFontSize(8.5)
        doc.setFont("helvetica", "normal")
        const courseName = inc.courses?.name ? String(inc.courses.name) : "N/A"
        const categoryName = inc.category ? String(inc.category) : "—"
        const meta = `Parcours : ${courseName}  •  Catégorie : ${categoryName}`
        const metaLines = doc.splitTextToSize(meta, rightW)
        doc.text((metaLines[0] as string) || meta, rightX, y + 48)

        // Signalé par (si dispo)
        if (inc.reported_by) {
          doc.setTextColor(100, 116, 139)
          doc.setFontSize(8)
          doc.text(`Signalé par : ${String(inc.reported_by)}`, rightX, y + 56)
        }

        // Description (3 lignes max, clean)
        if (inc.description) {
          doc.setTextColor(30, 41, 59)
          doc.setFontSize(9)
          const descLines = doc.splitTextToSize(String(inc.description), rightW)
          const shown = descLines.slice(0, inc.reported_by ? 3 : 4)
          doc.text(shown as any, rightX, y + (inc.reported_by ? 66 : 60))
        }

        // Ligne de séparation subtile en bas
        doc.setDrawColor(241, 245, 249)
        doc.setLineWidth(0.5)
        doc.line(cardX, y + cardHeight, cardX + cardW, y + cardHeight)

        return cardHeight + 5 // Retourner la hauteur utilisée + espacement
      }

      // Nouvelle page pour les fiches incidents
      doc.addPage()
      addHeader(doc, clubName || clubBrand?.nom || "Golf Club", pageWidth, brandRgb, logoBase64)
      
      doc.setFontSize(18)
      doc.setFont("helvetica", "bold")
      doc.setTextColor(30, 41, 59)
      doc.text("Fiches d'Intervention", pageWidth / 2, 45, { align: "center" })
      
      let startY = 55
      currentPage++

      // Dessiner chaque incident comme une fiche professionnelle
      filteredIncidents.forEach((inc: any, index: number) => {
        // Vérifier si on a besoin d'une nouvelle page
        if (startY > pageHeight - 100) {
          // Footer de la page actuelle
          addFooter(doc, pageWidth, pageHeight, currentPage, totalPages, generatedByName, logoBase64)
          
          // Nouvelle page
          doc.addPage()
          currentPage++
          addHeader(doc, clubName || clubBrand?.nom || "Golf Club", pageWidth, brandRgb, logoBase64)
          startY = 55
        }

        // Dessiner la fiche incident
        const cardHeight = drawIncidentCard(inc, startY)
        startY += cardHeight
      })

      // Footer de la dernière page
      addFooter(doc, pageWidth, pageHeight, currentPage, totalPages, generatedByName, logoBase64)
    }

    // Recalculer le nombre total de pages réel
    totalPages = doc.getNumberOfPages()
    
    // Mettre à jour les numéros de page sur toutes les pages
    for (let i = 1; i <= totalPages; i++) {
      doc.setPage(i)
      const footerY = pageHeight - 15
      
      // Effacer l'ancien footer
      doc.setFillColor(255, 255, 255)
      doc.rect(0, footerY - 10, pageWidth, 15, "F")
      
      // Redessiner le footer avec le bon numéro
      addFooter(doc, pageWidth, pageHeight, i, totalPages, generatedByName, logoBase64)
    }

    // Ajouter les notes internes si demandé (détaillé uniquement)
    if (reportType === "detailed" && includeNotes) {
      const notesIncidents = filteredIncidents.filter((inc: any) => inc.internal_note)
      if (notesIncidents.length > 0) {
        let notesY = (doc as any).lastAutoTable.finalY + 20
        
        if (notesY > pageHeight - 50) {
          doc.addPage()
          notesY = 20
        }

        doc.setFontSize(16)
        doc.setFont("helvetica", "bold")
        doc.text("Notes Internes", 20, notesY)

        notesIncidents.forEach((inc: any, index: number) => {
          if (notesY > pageHeight - 50) {
            doc.addPage()
            notesY = 20
          }

          const locationLabel = getDisplayLocation(inc, locationsMap)

          doc.setFontSize(10)
          doc.setFont("helvetica", "bold")
          doc.text(`${locationLabel} - ${new Date(inc.created_at).toLocaleDateString("fr-FR")}`, 20, notesY + 10)
          
          doc.setFontSize(9)
          doc.setFont("helvetica", "normal")
          const splitNote = doc.splitTextToSize(inc.internal_note || "", pageWidth - 40)
          doc.text(splitNote, 20, notesY + 18)
          
          notesY += 10 + splitNote.length * 5
        })
      }
    }

    // Générer le buffer
    const pdfBuffer = Buffer.from(doc.output("arraybuffer"))

    return new NextResponse(pdfBuffer, {
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="Rapport_GreenLog_${new Date().toISOString().split("T")[0]}.pdf"`,
      },
    })
  } catch (error: any) {
    logger.error("api/export/pdf", error)
    return NextResponse.json({ error: error.message || "Erreur lors de la génération du PDF" }, { status: 500 })
  }
}

