import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { logger } from "@/lib/logger"
import { downloadMetaMediaAndUpload } from "@/lib/whatsapp/meta-media"
import { notifyPoleStaffNewIncident, getGolfForIncident, createMagicLink } from "@/lib/whatsapp/notifications"

export const dynamic = "force-dynamic"
export const fetchCache = "force-no-store"

const META_GRAPH_API = "https://graph.facebook.com/v21.0"

const FLOW_STEP = {
  POLE: "pole",
  COURSE: "course",
  HOLE: "hole",
  CATEGORY: "category",
  LOCATION: "location",
  DETAILS: "details",
  PHOTO: "photo",
  DONE: "done",
} as const

const FLOW_TIMEOUT_MS = 30 * 60 * 1000 // 30 minutes

// Mots pour démarrer / annuler / réponse rapide
const START_KEYWORDS = ["bonjour", "salut", "allo", "coucou", "hello", "hi", "signalement", "incident", "problème"]
const CANCEL_KEYWORDS = ["annuler", "stop", "abandon", "quit"]
const SKIP_KEYWORDS = ["non", "non merci", "skip", "passer", "pas de photo", "aucune"]
const QUICK_ASSIGN_KEYWORDS = ["1", "ok", "oui", "je prends", "je m'en occupe"]

/**
 * GET - Vérification du Webhook Meta
 */
export async function GET(request: Request) {
  const { searchParams } = new URL(request.url)
  const mode = searchParams.get("hub.mode")
  const token = searchParams.get("hub.verify_token")
  const challenge = searchParams.get("hub.challenge")
  const verifyToken = process.env.WHATSAPP_VERIFY_TOKEN || process.env.VERIFY_TOKEN

  if (mode === "subscribe" && token === verifyToken && challenge) {
    return new NextResponse(challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    })
  }
  return new NextResponse("Forbidden", { status: 403 })
}

/** Vérifie la signature X-Hub-Signature-256 (optionnel si META_APP_SECRET non défini) */
async function verifyMetaSignature(request: Request, rawBody: string): Promise<boolean> {
  const secret = process.env.META_APP_SECRET || process.env.WHATSAPP_APP_SECRET
  if (!secret) return true

  const sig = request.headers.get("x-hub-signature-256")
  if (!sig?.startsWith("sha256=")) return false

  const expected = sig.slice(7)
  const crypto = await import("crypto")
  const hmac = crypto.createHmac("sha256", secret)
  hmac.update(rawBody)
  const computed = hmac.digest()
  try {
    if (/^[a-f0-9]{64}$/i.test(expected)) {
      return crypto.timingSafeEqual(computed, Buffer.from(expected, "hex"))
    }
    return crypto.timingSafeEqual(computed, Buffer.from(expected, "base64"))
  } catch {
    return false
  }
}

/**
 * POST - Flux conversationnel de signalement WhatsApp
 * Étapes : Catégorie → Lieu → Détails → Photo (optionnel)
 */
export async function POST(request: Request) {
  try {
    const rawBody = await request.text()
    if (!(await verifyMetaSignature(request, rawBody))) {
      return new NextResponse("Unauthorized", { status: 401 })
    }
    const body = JSON.parse(rawBody) as MetaWebhookPayload

    if (body.object !== "whatsapp_business_account" || !body.entry?.length) {
      return NextResponse.json({ ok: true })
    }

    for (const entry of body.entry) {
      for (const change of entry.changes || []) {
        const value = change.value
        if (value.statuses?.length) continue

        const messages = value.messages
        if (!messages?.length) continue

        const phoneNumberId = value.metadata?.phone_number_id
        if (!phoneNumberId) {
          logger.error("WhatsApp", "Pas de phone_number_id dans metadata")
          continue
        }

        for (const msg of messages) {
          const senderId = msg.from
          const admin = createAdminClient()

          // Résolution golf + club
          const { data: golf, error: golfError } = await admin
            .from("golfs")
            .select("id, name")
            .eq("whatsapp_phone_number_id", String(phoneNumberId))
            .single()

          if (golfError || !golf) {
            logger.error("WhatsApp", golfError)
            await sendReply(phoneNumberId, senderId, "❌ Numéro non configuré. Contactez l'administrateur.")
            continue
          }

          const { data: clubs } = await admin
            .from("clubs")
            .select("id")
            .eq("golf_id", golf.id)
            .limit(1)
          const club = clubs?.[0]

          if (!club) {
            await sendReply(phoneNumberId, senderId, "❌ Configuration incomplète. Contactez l'administrateur.")
            continue
          }

          const textBody = extractTextBody(msg)
          const isImage = msg.type === "image" && !!msg.image?.id

          await processMessage(admin, {
            phoneNumberId,
            senderId,
            golfId: golf.id,
            golfName: golf.name,
            clubId: club.id,
            textBody: textBody?.trim() ?? "",
            isImage,
            imageMediaId: msg.image?.id,
          })
        }
      }
    }

    return NextResponse.json({ ok: true })
  } catch (error) {
    logger.error("WhatsApp", error)
    return NextResponse.json({ error: "Internal error" }, { status: 500 })
  }
}

type ProcessContext = {
  phoneNumberId: string
  senderId: string
  golfId: string
  golfName: string
  clubId: string
  textBody: string
  isImage: boolean
  imageMediaId?: string
}

async function processMessage(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext
): Promise<void> {
  const { phoneNumberId, senderId, golfId, golfName, clubId, textBody, isImage, imageMediaId } = ctx

  // Récupérer ou créer l'état du flux
  const { data: state } = await admin
    .from("whatsapp_flow_state")
    .select("*")
    .eq("sender_id", senderId)
    .eq("phone_number_id", phoneNumberId)
    .single()

  const now = new Date().toISOString()
  const stateStale = state && new Date(state.updated_at).getTime() < Date.now() - FLOW_TIMEOUT_MS

  // Démarrer un nouveau flux : bonjour / message de démarrage ou état expiré
  const isStart = !textBody || START_KEYWORDS.some((k) => textBody.toLowerCase().includes(k))
  if ((!state || stateStale) && (isStart || !state)) {
    if (stateStale && state) {
      await admin.from("whatsapp_flow_state").delete().eq("id", state.id)
    }
    return await startFlow(admin, phoneNumberId, senderId, golfId, golfName, clubId)
  }

  // Annuler
  if (CANCEL_KEYWORDS.some((k) => textBody.toLowerCase().includes(k))) {
    if (state) await admin.from("whatsapp_flow_state").delete().eq("id", state.id)
    await sendReply(phoneNumberId, senderId, "✅ Signalement annulé. Tapez *Bonjour* pour recommencer.")
    return
  }

  // Réponse rapide "1" / "OK" pour s'auto-assigner
  const isQuickAssign = QUICK_ASSIGN_KEYWORDS.some((k) => textBody.toLowerCase().trim() === k.toLowerCase())
  if (isQuickAssign && !state) {
    await handleQuickAssign(admin, phoneNumberId, senderId, clubId)
    return
  }

  if (!state) {
    await sendReply(phoneNumberId, senderId, "👋 Bonjour ! Tapez *Bonjour* pour commencer un signalement.")
    return
  }

  // Image reçue en dehors de l'étape photo → rappeler la consigne
  if (isImage && state.step !== FLOW_STEP.PHOTO) {
    const prompts: Record<string, string> = {
      [FLOW_STEP.POLE]: "🎯 Répondez par le *numéro* ou le *nom* du pôle.",
      [FLOW_STEP.COURSE]: "⛳ Répondez par le *numéro* ou le *nom* du parcours.",
      [FLOW_STEP.HOLE]: "🕳️ Indiquez le *numéro du trou* (1 à 18).",
      [FLOW_STEP.CATEGORY]: "📂 Répondez par le *numéro* ou le *nom* de la catégorie.",
      [FLOW_STEP.LOCATION]: "📍 Répondez par le *numéro* ou le *nom* du lieu.",
      [FLOW_STEP.DETAILS]: "📝 Décrivez le problème en quelques mots (texte uniquement).",
    }
    await sendReply(phoneNumberId, senderId, prompts[state.step] ?? "Merci de suivre les instructions.")
    return
  }

  switch (state.step) {
    case FLOW_STEP.POLE:
      await handlePoleStep(admin, ctx, state, textBody)
      break
    case FLOW_STEP.COURSE:
      await handleCourseStep(admin, ctx, state, textBody)
      break
    case FLOW_STEP.HOLE:
      await handleHoleStep(admin, ctx, state, textBody)
      break
    case FLOW_STEP.CATEGORY:
      await handleCategoryStep(admin, ctx, state, textBody)
      break
    case FLOW_STEP.LOCATION:
      await handleLocationStep(admin, ctx, state, textBody)
      break
    case FLOW_STEP.DETAILS:
      await handleDetailsStep(admin, ctx, state, textBody)
      break
    case FLOW_STEP.PHOTO:
      await handlePhotoStep(admin, ctx, state, textBody, isImage, imageMediaId)
      break
    default:
      await startFlow(admin, phoneNumberId, senderId, golfId, golfName, clubId)
  }
}

async function startFlow(
  admin: ReturnType<typeof createAdminClient>,
  phoneNumberId: string,
  senderId: string,
  golfId: string,
  golfName: string,
  clubId: string
): Promise<void> {
  const { data: poles } = await admin
    .from("poles")
    .select("id, name, label")
    .eq("club_id", clubId)
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true })

  if (!poles?.length) {
    // Pas de pôles : flux simplifié (catégorie directe)
    return await startFlowCategory(admin, phoneNumberId, senderId, golfId, golfName, clubId)
  }

  const list = poles.map((p, i) => `${i + 1}. ${p.label || p.name}`).join("\n")
  await admin
    .from("whatsapp_flow_state")
    .upsert(
      {
        sender_id: senderId,
        phone_number_id: phoneNumberId,
        golf_id: golfId,
        club_id: clubId,
        step: FLOW_STEP.POLE,
        pole_id: null,
        course_id: null,
        hole_number: null,
        category_id: null,
        location_id: null,
        description: null,
        photo_url: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "sender_id,phone_number_id" }
    )

  await sendReply(
    phoneNumberId,
    senderId,
    `👋 Bonjour ! Bienvenue sur le signalement ${golfName}.\n\n🎯 *Quel pôle ?*\nRépondez par le numéro ou le nom :\n\n${list}\n\n_(Tapez *annuler* pour abandonner)_`
  )
}

async function startFlowCategory(
  admin: ReturnType<typeof createAdminClient>,
  phoneNumberId: string,
  senderId: string,
  golfId: string,
  golfName: string,
  clubId: string,
  poleId?: string | null
): Promise<void> {
  let query = admin.from("categories").select("id, name, display_order").eq("club_id", clubId).eq("is_active", true)
  if (poleId) query = query.eq("pole_id", poleId)

  const { data: categories } = await query.order("display_order", { ascending: true })

  if (!categories?.length) {
    await admin.from("whatsapp_flow_state").upsert(
      {
        sender_id: senderId,
        phone_number_id: phoneNumberId,
        golf_id: golfId,
        club_id: clubId,
        step: FLOW_STEP.DETAILS,
        pole_id: poleId ?? null,
        description: null,
        photo_url: null,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "sender_id,phone_number_id" }
    )
    await sendReply(phoneNumberId, senderId, `👋 Bienvenue !\n\n📝 Décrivez le problème en quelques mots :`)
    return
  }

  const list = categories.map((c, i) => `${i + 1}. ${c.name}`).join("\n")
  await admin.from("whatsapp_flow_state").upsert(
    {
      sender_id: senderId,
      phone_number_id: phoneNumberId,
      golf_id: golfId,
      club_id: clubId,
      step: FLOW_STEP.CATEGORY,
      pole_id: poleId ?? null,
      category_id: null,
      location_id: null,
      description: null,
      photo_url: null,
      updated_at: new Date().toISOString(),
    },
    { onConflict: "sender_id,phone_number_id" }
  )
  await sendReply(phoneNumberId, senderId, `📂 *Dans quelle catégorie ?*\nRépondez par le numéro ou le nom :\n\n${list}`)
}

async function handlePoleStep(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext,
  state: { id: string; club_id: string },
  textBody: string
): Promise<void> {
  const { phoneNumberId, senderId, golfId, golfName, clubId } = ctx

  const { data: poles } = await admin
    .from("poles")
    .select("id, name, label")
    .eq("club_id", clubId)
    .eq("is_active", true)
    .order("display_order", { ascending: true })
    .order("name", { ascending: true })

  const trimmed = textBody.trim()
  let poleId: string | null = null
  let poleName: string | null = null

  const num = parseInt(trimmed, 10)
  if (!isNaN(num) && num >= 1 && num <= (poles?.length ?? 0)) {
    const p = poles![num - 1]
    poleId = p.id
    poleName = p.name
  } else if (poles) {
    const byName = poles.find(
      (p) =>
        p.name?.toLowerCase() === trimmed.toLowerCase() ||
        (p.label || "").toLowerCase() === trimmed.toLowerCase()
    )
    if (byName) {
      poleId = byName.id
      poleName = byName.name
    }
  }

  if (!poleId) {
    const list = poles?.map((p, i) => `${i + 1}. ${p.label || p.name}`).join("\n") ?? ""
    await sendReply(phoneNumberId, senderId, `❓ Répondez par le *numéro* ou le *nom* du pôle :\n\n${list}`)
    return
  }

  // Parcours associés à ce pôle (via pole_id sur courses)
  const { data: courses } = await admin
    .from("courses")
    .select("id, name, hole_count")
    .eq("club_id", clubId)
    .eq("pole_id", poleId)
    .eq("is_active", true)
    .order("name", { ascending: true })

  if (courses?.length) {
    await admin
      .from("whatsapp_flow_state")
      .update({
        step: FLOW_STEP.COURSE,
        pole_id: poleId,
        course_id: null,
        hole_number: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", state.id)

    const list = courses.map((c, i) => `${i + 1}. ${c.name}`).join("\n")
    await sendReply(phoneNumberId, senderId, `⛳ *Quel parcours ?*\nRépondez par le numéro ou le nom :\n\n${list}`)
    return
  }

  await admin
    .from("whatsapp_flow_state")
    .update({
      step: FLOW_STEP.CATEGORY,
      pole_id: poleId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", state.id)

  await startFlowCategory(admin, phoneNumberId, senderId, golfId, golfName, clubId, poleId)
}

async function handleCourseStep(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext,
  state: { id: string; pole_id: string | null },
  textBody: string
): Promise<void> {
  const { phoneNumberId, senderId, golfId, golfName, clubId } = ctx

  if (!state.pole_id) {
    await startFlowCategory(admin, phoneNumberId, senderId, golfId, golfName, clubId, null)
    return
  }

  const { data: courses } = await admin
    .from("courses")
    .select("id, name, hole_count")
    .eq("club_id", clubId)
    .eq("pole_id", state.pole_id)
    .eq("is_active", true)
    .order("name", { ascending: true })

  const trimmed = textBody.trim()
  let courseId: string | null = null
  let holeCount = 18

  const num = parseInt(trimmed, 10)
  if (!isNaN(num) && num >= 1 && num <= (courses?.length ?? 0)) {
    const c = courses![num - 1]
    courseId = c.id
    holeCount = c.hole_count ?? 18
  } else if (courses) {
    const byName = courses.find((c) => c.name?.toLowerCase() === trimmed.toLowerCase())
    if (byName) {
      courseId = byName.id
      holeCount = byName.hole_count ?? 18
    }
  }

  if (!courseId) {
    const list = courses?.map((c, i) => `${i + 1}. ${c.name}`).join("\n") ?? ""
    await sendReply(phoneNumberId, senderId, `❓ Répondez par le *numéro* ou le *nom* du parcours :\n\n${list}`)
    return
  }

  await admin
    .from("whatsapp_flow_state")
    .update({
      step: FLOW_STEP.HOLE,
      course_id: courseId,
      hole_number: null,
      updated_at: new Date().toISOString(),
    })
    .eq("id", state.id)

  await sendReply(
    phoneNumberId,
    senderId,
    `🕳️ *Quel trou ?*\nIndiquez le numéro (1 à ${holeCount}) :`
  )
}

async function handleHoleStep(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext,
  state: { id: string; course_id: string | null; pole_id: string | null },
  textBody: string
): Promise<void> {
  const { phoneNumberId, senderId, golfId, golfName, clubId } = ctx

  let holeCount = 18
  if (state.course_id) {
    const { data: course } = await admin
      .from("courses")
      .select("hole_count")
      .eq("id", state.course_id)
      .single()
    holeCount = course?.hole_count ?? 18
  }

  const num = parseInt(textBody.trim(), 10)
  if (isNaN(num) || num < 1 || num > holeCount) {
    await sendReply(phoneNumberId, senderId, `❓ Indiquez un numéro de trou entre *1* et *${holeCount}* :`)
    return
  }

  await admin
    .from("whatsapp_flow_state")
    .update({
      step: FLOW_STEP.CATEGORY,
      hole_number: num,
      updated_at: new Date().toISOString(),
    })
    .eq("id", state.id)

  await startFlowCategory(admin, phoneNumberId, senderId, golfId, golfName, clubId, state.pole_id)
}

async function handleCategoryStep(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext,
  state: { id: string; club_id: string; pole_id?: string | null; course_id?: string | null; hole_number?: number | null },
  textBody: string
): Promise<void> {
  const { phoneNumberId, senderId, golfId, golfName, clubId } = ctx

  let catQuery = admin.from("categories").select("id, name, display_order").eq("club_id", clubId).eq("is_active", true)
  if (state.pole_id) catQuery = catQuery.eq("pole_id", state.pole_id)
  const { data: categories } = await catQuery.order("display_order", { ascending: true })

  const trimmed = textBody.trim()
  let categoryId: string | null = null

  const num = parseInt(trimmed, 10)
  if (!isNaN(num) && num >= 1 && num <= (categories?.length ?? 0)) {
    categoryId = categories![num - 1].id
  } else if (categories) {
    const byName = categories.find(
      (c) => c.name.toLowerCase() === trimmed.toLowerCase()
    )
    if (byName) categoryId = byName.id
  }

  if (!categoryId) {
    const list = categories?.map((c, i) => `${i + 1}. ${c.name}`).join("\n") ?? ""
    await sendReply(
      phoneNumberId,
      senderId,
      `❓ Répondez par le *numéro* ou le *nom* de la catégorie :\n\n${list}`
    )
    return
  }

  // Si on a déjà parcours + trou → lieu = "Trou X", on skip l'étape lieu
  const alreadyHasLocation = state.course_id && state.hole_number

  if (alreadyHasLocation) {
    await admin
      .from("whatsapp_flow_state")
      .update({
        step: FLOW_STEP.DETAILS,
        category_id: categoryId,
        location_id: null,
        updated_at: new Date().toISOString(),
      })
      .eq("id", state.id)

    await sendReply(
      phoneNumberId,
      senderId,
      `📝 *Décrivez le problème* en quelques mots :`
    )
    return
  }

  // Sinon : récupérer les lieux pour cette catégorie
  const { data: subcats } = await admin
    .from("subcategories")
    .select("id")
    .eq("category_id", categoryId)

  let locations: { id: string; name: string }[] = []
  if (subcats?.length) {
    const subcatIds = subcats.map((s) => s.id)
    const { data: locs } = await admin
      .from("locations")
      .select("id, name")
      .in("subcategory_id", subcatIds)
      .eq("is_active", true)
    locations = locs ?? []
  }

  if (!locations.length) {
    const { data: allLocs } = await admin
      .from("locations")
      .select("id, name")
      .eq("club_id", clubId)
      .eq("is_active", true)
    locations = allLocs ?? []
  }

  await admin
    .from("whatsapp_flow_state")
    .update({
      step: locations.length ? FLOW_STEP.LOCATION : FLOW_STEP.DETAILS,
      category_id: categoryId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", state.id)

  if (locations.length) {
    const list = locations.map((l, i) => `${i + 1}. ${l.name}`).join("\n")
    await sendReply(
      phoneNumberId,
      senderId,
      `📍 *Quel lieu / quel emplacement ?*\nRépondez par le numéro ou le nom :\n\n${list}`
    )
  } else {
    await sendReply(
      phoneNumberId,
      senderId,
      `📝 *Décrivez le problème* en quelques mots :`
    )
  }
}

async function handleLocationStep(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext,
  state: { id: string; category_id: string | null; club_id: string },
  textBody: string
): Promise<void> {
  const { phoneNumberId, senderId, clubId } = ctx

  let locations: { id: string; name: string }[] = []
  if (state.category_id) {
    const { data: subcats } = await admin
      .from("subcategories")
      .select("id")
      .eq("category_id", state.category_id)
    const subcatIds = subcats?.map((s) => s.id) ?? []
    if (subcatIds.length) {
      const { data } = await admin
        .from("locations")
        .select("id, name")
        .in("subcategory_id", subcatIds)
        .eq("is_active", true)
      locations = data ?? []
    }
  }
  if (!locations.length) {
    const { data } = await admin
      .from("locations")
      .select("id, name")
      .eq("club_id", clubId)
      .eq("is_active", true)
    locations = data ?? []
  }

  const trimmed = textBody.trim()
  let locationId: string | null = null

  const num = parseInt(trimmed, 10)
  if (!isNaN(num) && num >= 1 && num <= locations.length) {
    locationId = locations[num - 1].id
  } else {
    const byName = locations.find((l) => l.name.toLowerCase() === trimmed.toLowerCase())
    if (byName) locationId = byName.id
  }

  if (!locationId && locations.length > 0) {
    const list = locations.map((l, i) => `${i + 1}. ${l.name}`).join("\n")
    await sendReply(phoneNumberId, senderId, `❓ Répondez par le *numéro* ou le *nom* du lieu :\n\n${list}`)
    return
  }

  await admin
    .from("whatsapp_flow_state")
    .update({
      step: FLOW_STEP.DETAILS,
      location_id: locationId,
      updated_at: new Date().toISOString(),
    })
    .eq("id", state.id)

  await sendReply(phoneNumberId, senderId, `📝 *Décrivez le problème* en quelques mots :`)
}

async function handleDetailsStep(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext,
  state: { id: string },
  textBody: string
): Promise<void> {
  const { phoneNumberId, senderId } = ctx

  if (!textBody || textBody.length < 3) {
    await sendReply(phoneNumberId, senderId, "📝 Veuillez décrire le problème en au moins quelques mots.")
    return
  }

  await admin
    .from("whatsapp_flow_state")
    .update({
      step: FLOW_STEP.PHOTO,
      description: textBody,
      updated_at: new Date().toISOString(),
    })
    .eq("id", state.id)

  await sendReply(
    phoneNumberId,
    senderId,
    "📷 Souhaitez-vous joindre une *photo* ?\nRépondez *oui* / *non* ou envoyez directement la photo."
  )
}

async function handlePhotoStep(
  admin: ReturnType<typeof createAdminClient>,
  ctx: ProcessContext,
  state: { id: string; category_id: string | null; location_id: string | null; description: string | null },
  textBody: string,
  isImage: boolean,
  imageMediaId?: string
): Promise<void> {
  const { phoneNumberId, senderId, golfId, golfName, clubId } = ctx

  let photoUrl: string | null = null

  if (isImage && imageMediaId) {
    try {
      photoUrl = await downloadMetaMediaAndUpload(imageMediaId, `wa-${senderId}`)
    } catch (e) {
      logger.error("WhatsApp", e)
      await sendReply(phoneNumberId, senderId, "❌ Erreur lors de l'envoi de la photo. On enregistre sans photo.")
    }
  } else if (SKIP_KEYWORDS.some((k) => textBody.toLowerCase().includes(k))) {
    // Pas de photo, on valide
  } else if (textBody.toLowerCase().includes("oui")) {
    await sendReply(phoneNumberId, senderId, "📷 Envoyez la photo maintenant (ou tapez *non* pour passer).")
    return
  } else if (textBody && !photoUrl) {
    await sendReply(
      phoneNumberId,
      senderId,
      "📷 Répondez *oui* pour envoyer une photo, *non* pour passer."
    )
    return
  }

  // Créer l'incident — récupérer pole/pole_id depuis la catégorie
  const defaultPriority = "Medium"
  let priority = defaultPriority
  let categoryName = "Autre"
  let poleName: string | null = null
  let poleId: string | null = null

  if (state.category_id) {
    const { data: cat } = await admin
      .from("categories")
      .select("default_priority, name, pole, pole_id")
      .eq("id", state.category_id)
      .single()
    if (cat) {
      priority = (cat.default_priority as string) || defaultPriority
      categoryName = (cat.name as string) || "Autre"
      poleName = (cat.pole as string) || null
      poleId = (cat.pole_id as string) || null
    }
  }

  // Si pas de pole via catégorie, essayer via le lieu (location -> subcategory -> category)
  if (!poleName && state.location_id) {
    const { data: loc } = await admin
      .from("locations")
      .select("subcategory_id")
      .eq("id", state.location_id)
      .single()
    if (loc?.subcategory_id) {
      const { data: sub } = await admin
        .from("subcategories")
        .select("category_id")
        .eq("id", loc.subcategory_id)
        .single()
      if (sub?.category_id) {
        const { data: cat } = await admin
          .from("categories")
          .select("pole, pole_id")
          .eq("id", sub.category_id)
          .single()
        if (cat) {
          poleName = (cat.pole as string) || null
          poleId = (cat.pole_id as string) || null
        }
      }
    }
  }

  // Fallback si aucun pôle trouvé (ex: flux sans catégories)
  if (!poleName) poleName = "SPORTIF"

  const st = state as { course_id?: string | null; hole_number?: number | null }
  let locationStr: string | null = null
  if (st.hole_number) locationStr = `Trou ${st.hole_number}`
  else if (state.location_id) {
    const { data: loc } = await admin.from("locations").select("name").eq("id", state.location_id).single()
    locationStr = loc?.name ?? null
  }

  const { data: incident, error: insertError } = await admin
    .from("incidents")
    .insert({
      club_id: clubId,
      golf_id: golfId,
      course_id: st.course_id ?? null,
      hole_number: st.hole_number ?? null,
      category_id: state.category_id,
      location_id: state.location_id,
      subcategory_id: null,
      description: state.description ?? "",
      photo_url: photoUrl,
      status: "OPEN",
      priority,
      reported_by: senderId,
      category: categoryName,
      pole: poleName,
      pole_id: poleId,
      location: locationStr,
      is_active: true,
    })
    .select("id, ticket_code")
    .single()

  if (insertError) {
    logger.error("WhatsApp", insertError)
    await sendReply(phoneNumberId, senderId, "❌ Erreur lors de l'enregistrement. Veuillez réessayer.")
    return
  }

  await admin.from("whatsapp_flow_state").delete().eq("id", state.id)

  const code = incident?.ticket_code ?? incident?.id?.slice(0, 8) ?? "N/A"

  // Envoyer la confirmation au signaleur
  await sendReply(
    phoneNumberId,
    senderId,
    `✅ *Incident enregistré* pour ${golfName} !\n\nTicket : ${code}\n\nMerci pour votre signalement.`
  )

  // Récupérer les infos du golf et du lieu pour les notifications
  const golf = await getGolfForIncident(golfId)
  let locationName: string | null = null
  if (state.location_id) {
    const { data: loc } = await admin
      .from("locations")
      .select("name")
      .eq("id", state.location_id)
      .single()
    locationName = loc?.name || null
  }

  // Envoyer les notifications WhatsApp aux employés du pôle (en background)
  if (golf && incident) {
    const fullIncident = {
      id: incident.id,
      ticket_code: incident.ticket_code,
      description: state.description,
      category: categoryName,
      priority,
      photo_url: photoUrl,
      pole: poleName,
      pole_id: poleId,
      club_id: clubId,
      golf_id: golfId,
    }
    notifyPoleStaffNewIncident(fullIncident, golf, locationName || undefined)
      .then(({ notified, failed }) => {
        if (notified.length > 0) logger.info("WhatsApp", `${notified.length} notifications envoyées`)
        if (failed.length > 0) logger.warn("WhatsApp", `${failed.length} échec(s) envoi`)
      })
      .catch((e) => logger.error("WhatsApp", e))
  }
}

/**
 * Gère la réponse rapide "1" / "OK" pour s'auto-assigner au dernier incident notifié
 */
async function handleQuickAssign(
  admin: ReturnType<typeof createAdminClient>,
  phoneNumberId: string,
  senderId: string,
  clubId: string
): Promise<void> {
  // Trouver le staff par son numéro de téléphone
  const phoneDigits = senderId.replace(/\D/g, "")
  const phoneVariants = [
    phoneDigits,
    `+${phoneDigits}`,
    phoneDigits.startsWith("33") ? `+${phoneDigits}` : null,
    phoneDigits.startsWith("33") ? `0${phoneDigits.slice(2)}` : null,
  ].filter(Boolean)

  const { data: staffMember } = await admin
    .from("staff")
    .select("id, first_name, last_name, phone")
    .eq("club_id", clubId)
    .eq("is_active", true)
    .or(phoneVariants.map(p => `phone.ilike.%${p?.slice(-9)}%`).join(","))
    .limit(1)
    .single()

  if (!staffMember) {
    await sendReply(
      phoneNumberId,
      senderId,
      "❓ Numéro non reconnu. Contactez votre administrateur pour associer votre numéro."
    )
    return
  }

  // Trouver le magic link le plus récent pour ce staff
  const { data: magicLink } = await admin
    .from("magic_links")
    .select("id, incident_id, incident:incident_id(ticket_code, status)")
    .eq("staff_id", staffMember.id)
    .order("created_at", { ascending: false })
    .limit(1)
    .single()

  if (!magicLink) {
    await sendReply(
      phoneNumberId,
      senderId,
      "❓ Aucun incident en attente. Vous n'avez pas de signalement à prendre en charge."
    )
    return
  }

  const incidentData = magicLink.incident as any
  if (incidentData?.status === "RESOLVED" || incidentData?.status === "ARCHIVED") {
    await sendReply(
      phoneNumberId,
      senderId,
      `ℹ️ L'incident ${incidentData.ticket_code || "N/A"} est déjà traité.`
    )
    return
  }

  // Assigner le staff à l'incident
  const { error: assignError } = await admin
    .from("incident_assignees")
    .upsert(
      {
        incident_id: magicLink.incident_id,
        staff_id: staffMember.id,
        assigned_at: new Date().toISOString(),
      },
      { onConflict: "incident_id,staff_id" }
    )

  if (assignError && assignError.code !== "23505") {
    await sendReply(phoneNumberId, senderId, "❌ Erreur lors de l'assignation. Réessayez.")
    return
  }

  // Passer le statut en IN_PROGRESS
  await admin
    .from("incidents")
    .update({ status: "IN_PROGRESS", assigned_to: staffMember.id })
    .eq("id", magicLink.incident_id)

  const ticketCode = incidentData?.ticket_code || magicLink.incident_id.slice(0, 8)
  await sendReply(
    phoneNumberId,
    senderId,
    `✅ *${staffMember.first_name}*, vous êtes assigné à l'incident *${ticketCode}* !\n\nStatut passé à "En cours".`
  )
}

function extractTextBody(msg: MetaMessage): string {
  if (msg.text?.body) return msg.text.body
  if (msg.caption) return msg.caption
  return ""
}

async function sendReply(
  phoneNumberId: string,
  to: string,
  body: string
): Promise<void> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_WHATSAPP_ACCESS_TOKEN
  if (!token) {
    logger.error("WhatsApp", "WHATSAPP_ACCESS_TOKEN non configuré")
    return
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
      to: to.replace(/\D/g, ""),
      type: "text",
      text: { body },
    }),
  })

  if (!res.ok) {
    const err = await res.text()
    logger.error("WhatsApp", err)
  }
}

// Types Meta
interface MetaWebhookPayload {
  object?: string
  entry?: {
    id: string
    changes?: {
      value: {
        messaging_product?: string
        metadata?: { display_phone_number?: string; phone_number_id?: string }
        contacts?: Array<{ wa_id: string; profile?: { name: string } }>
        messages?: MetaMessage[]
        statuses?: unknown[]
      }
      field?: string
    }[]
  }[]
}

interface MetaMessage {
  from: string
  id: string
  timestamp: string
  type?: string
  text?: { body: string }
  caption?: string
  image?: { id: string; mime_type?: string }
}
