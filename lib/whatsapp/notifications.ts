import { createAdminClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"
import { randomBytes } from "crypto"
import { translatePriority, translateStatus } from "@/lib/utils"

const META_GRAPH_API = "https://graph.facebook.com/v21.0"

interface Staff {
  id: string
  first_name: string
  last_name: string
  phone: string | null
}

interface Incident {
  id: string
  ticket_code: string | null
  description: string | null
  category: string | null
  priority: string
  photo_url: string | null
  pole: string | null
  pole_id: string | null
  club_id: string
  golf_id: string
}

interface Golf {
  id: string
  name: string
  whatsapp_phone_number_id: string | null
}

/**
 * Génère un token unique pour magic link
 */
export function generateMagicToken(): string {
  return randomBytes(32).toString("hex") // 64 caractères
}

/**
 * Crée un magic link pour un incident et un staff (optionnel)
 */
export async function createMagicLink(
  incidentId: string,
  staffId?: string
): Promise<string> {
  const admin = createAdminClient()
  const token = generateMagicToken()

  await admin.from("magic_links").insert({
    token,
    incident_id: incidentId,
    staff_id: staffId || null,
  })

  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || process.env.VERCEL_URL || "http://localhost:3000"
  return `${baseUrl}/incident/${token}`
}

/**
 * Récupère tous les employés d'un pôle avec leur numéro de téléphone
 */
export async function getStaffByPole(
  clubId: string,
  poleId: string | null,
  poleName: string | null
): Promise<Staff[]> {
  const admin = createAdminClient()

  let query = admin
    .from("staff")
    .select("id, first_name, last_name, phone")
    .eq("club_id", clubId)
    .eq("is_active", true)
    .not("phone", "is", null)

  if (poleId) {
    query = query.or(`pole_id.eq.${poleId},pole.eq.ALL`)
  } else if (poleName) {
    query = query.in("pole", [poleName, "ALL"])
  } else {
    return []
  }

  const { data } = await query
  return (data || []).filter((s) => s.phone && s.phone.trim() !== "")
}

/**
 * Récupère le golf associé à un incident
 */
export async function getGolfForIncident(golfId: string): Promise<Golf | null> {
  const admin = createAdminClient()
  const { data } = await admin
    .from("golfs")
    .select("id, name, whatsapp_phone_number_id")
    .eq("id", golfId)
    .single()
  return data
}

/**
 * Formate le numéro de téléphone pour WhatsApp (digits only)
 */
function formatPhoneForWhatsApp(phone: string): string {
  return phone.replace(/\D/g, "")
}

/**
 * Envoie un message WhatsApp texte
 */
export async function sendWhatsAppMessage(
  phoneNumberId: string,
  to: string,
  message: string
): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_WHATSAPP_ACCESS_TOKEN
  if (!token) {
    logger.error("WhatsApp", "WHATSAPP_ACCESS_TOKEN non configuré")
    return false
  }

  const url = `${META_GRAPH_API}/${phoneNumberId}/messages`
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: formatPhoneForWhatsApp(to),
      type: "text",
      text: { body: message },
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    logger.error("WhatsApp", err)
    return false
  }
  return true
}

/**
 * Envoie un message WhatsApp avec image
 */
export async function sendWhatsAppImageMessage(
  phoneNumberId: string,
  to: string,
  imageUrl: string,
  caption: string
): Promise<boolean> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_WHATSAPP_ACCESS_TOKEN
  if (!token) {
    logger.error("WhatsApp", "WHATSAPP_ACCESS_TOKEN non configuré")
    return false
  }

  const url = `${META_GRAPH_API}/${phoneNumberId}/messages`
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${token}`,
    },
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: formatPhoneForWhatsApp(to),
      type: "image",
      image: {
        link: imageUrl,
        caption,
      },
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    logger.error("WhatsApp", err)
    return false
  }
  return true
}

/**
 * Envoie une notification de nouvel incident à tous les employés du pôle
 */
export async function notifyPoleStaffNewIncident(
  incident: Incident,
  golf: Golf,
  locationName?: string
): Promise<{ notified: string[]; failed: string[] }> {
  const notified: string[] = []
  const failed: string[] = []

  if (!golf.whatsapp_phone_number_id) {
    logger.warn("WhatsApp", "Golf sans phone_number_id configuré")
    return { notified, failed }
  }

  const staffList = await getStaffByPole(incident.club_id, incident.pole_id, incident.pole)
  if (staffList.length === 0) {
    logger.warn("WhatsApp", "Aucun employé avec téléphone pour ce pôle")
    return { notified, failed }
  }

  for (const staff of staffList) {
    if (!staff.phone) continue

    // Créer un magic link personnalisé pour cet employé
    const magicLink = await createMagicLink(incident.id, staff.id)

    // Construire le message
    const ticketCode = incident.ticket_code || incident.id.slice(0, 8)
    const category = incident.category || "Signalement"
    const location = locationName || incident.pole || "Non précisé"
    const priority = incident.priority || "Medium"
    const priorityEmoji = priority === "Critical" ? "🔴" : priority === "High" ? "🟠" : "🟡"
    const priorityLabel = translatePriority(priority as any)

    const message = `🚨 *Nouveau signalement* - ${golf.name}

📋 *Ticket :* ${ticketCode}
📂 *Catégorie :* ${category}
📍 *Lieu :* ${location}
${priorityEmoji} *Priorité :* ${priorityLabel}

📝 *Description :*
${incident.description || "Aucune description"}

👉 *Gérer l'incident :*
${magicLink}

💬 Répondez *1* pour vous assigner directement.`

    let success = false

    // Envoyer avec photo si disponible
    if (incident.photo_url) {
      success = await sendWhatsAppImageMessage(
        golf.whatsapp_phone_number_id,
        staff.phone,
        incident.photo_url,
        message
      )
    } else {
      success = await sendWhatsAppMessage(
        golf.whatsapp_phone_number_id,
        staff.phone,
        message
      )
    }

    if (success) {
      notified.push(`${staff.first_name} ${staff.last_name}`)
    } else {
      failed.push(`${staff.first_name} ${staff.last_name}`)
    }
  }

  return { notified, failed }
}

/**
 * Notifie les employés assignés (appelé depuis le dashboard)
 */
export async function notifyAssignedStaff(
  incidentId: string,
  assignedStaffIds: string[],
  assignedBy: string
): Promise<void> {
  const admin = createAdminClient()

  // Récupérer l'incident
  const { data: incident } = await admin
    .from("incidents")
    .select("id, ticket_code, description, category, priority, photo_url, pole, pole_id, club_id, golf_id")
    .eq("id", incidentId)
    .single()

  if (!incident) return

  // Récupérer le golf
  const golf = await getGolfForIncident(incident.golf_id)
  if (!golf?.whatsapp_phone_number_id) return

  // Récupérer les staff assignés avec leur téléphone
  const { data: staffList } = await admin
    .from("staff")
    .select("id, first_name, last_name, phone")
    .in("id", assignedStaffIds)
    .not("phone", "is", null)

  if (!staffList || staffList.length === 0) return

  // Liste des noms des co-assignés
  const allNames = staffList.map((s) => `${s.first_name} ${s.last_name}`)

  for (const staff of staffList) {
    if (!staff.phone) continue

    const magicLink = await createMagicLink(incident.id, staff.id)
    const ticketCode = incident.ticket_code || incident.id.slice(0, 8)
    const otherAssignees = allNames.filter((n) => n !== `${staff.first_name} ${staff.last_name}`)

    let coAssigneesText = ""
    if (otherAssignees.length > 0) {
      coAssigneesText = `\n👥 *Avec :* ${otherAssignees.join(", ")}`
    }

    const message = `📋 *Vous avez été assigné* par ${assignedBy}

🎫 *Ticket :* ${ticketCode}
📂 *Catégorie :* ${incident.category || "Signalement"}${coAssigneesText}

📝 ${incident.description || "Aucune description"}

👉 *Gérer l'incident :*
${magicLink}`

    await sendWhatsAppMessage(golf.whatsapp_phone_number_id, staff.phone, message)
  }
}

/**
 * Notifie les autres assignés d'un changement de statut
 */
export async function notifyStatusChange(
  incidentId: string,
  newStatus: string,
  changedByStaffId: string
): Promise<void> {
  const admin = createAdminClient()

  // Récupérer l'incident
  const { data: incident } = await admin
    .from("incidents")
    .select("id, ticket_code, golf_id")
    .eq("id", incidentId)
    .single()

  if (!incident) return

  // Récupérer le golf
  const golf = await getGolfForIncident(incident.golf_id)
  if (!golf?.whatsapp_phone_number_id) return

  // Récupérer tous les assignés sauf celui qui a fait le changement
  const { data: assignees } = await admin
    .from("incident_assignees")
    .select("staff_id")
    .eq("incident_id", incidentId)
    .neq("staff_id", changedByStaffId)

  if (!assignees || assignees.length === 0) return

  const staffIds = assignees.map((a) => a.staff_id)

  // Récupérer les infos des staff
  const { data: staffList } = await admin
    .from("staff")
    .select("id, first_name, last_name, phone")
    .in("id", staffIds)
    .not("phone", "is", null)

  if (!staffList || staffList.length === 0) return

  // Récupérer le nom de celui qui a changé
  const { data: changer } = await admin
    .from("staff")
    .select("first_name, last_name")
    .eq("id", changedByStaffId)
    .single()

  const changerName = changer ? `${changer.first_name} ${changer.last_name}` : "Un collègue"
  const ticketCode = incident.ticket_code || incident.id.slice(0, 8)

  const statusLabel = translateStatus(newStatus)

  const message = `ℹ️ *Mise à jour incident*

🎫 *Ticket :* ${ticketCode}
👤 *${changerName}* a passé le statut à *${statusLabel}*`

  for (const staff of staffList) {
    if (!staff.phone) continue
    await sendWhatsAppMessage(golf.whatsapp_phone_number_id, staff.phone, message)
  }
}
