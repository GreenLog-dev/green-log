"use server"

import { logger } from "@/lib/logger"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { revalidatePath } from "next/cache"
import { insertAuditLog } from "@/lib/audit"

export type ActionResult<T = void> = 
  | { success: true; data?: T }
  | { success: false; error: string }

/**
 * Crée un nouveau Golf. Réservé au super-admin.
 */
export async function createGolf(formData: FormData): Promise<ActionResult<{ id: string }>> {
  const name = formData.get("name") as string | null
  const slug = formData.get("slug") as string | null

  if (!name?.trim()) {
    return { success: false, error: "Le nom du golf est requis." }
  }
  if (!slug?.trim()) {
    return { success: false, error: "Le slug est requis." }
  }

  const sanitizedSlug = slug.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "Non authentifié." }
  }

  const adminClient = createAdminClient()
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "super-admin") {
    return { success: false, error: "Accès refusé. Réservé au super-admin." }
  }

  try {
    const { data: golf, error } = await adminClient
      .from("golfs")
      .insert({ name: name.trim(), slug: sanitizedSlug })
      .select("id")
      .single()

    if (error) {
      if (error.code === "23505") {
        return { success: false, error: "Un golf avec ce slug existe déjà." }
      }
      return { success: false, error: error.message }
    }

    // Créer un club par défaut pour ce golf (catégories, lieux, pôles seront propres à ce club)
    const clubNom = `${name.trim()} - Club principal`
    const { error: clubError } = await adminClient
      .from("clubs")
      .insert({
        nom: clubNom,
        golf_id: golf.id,
        api_key: `golf-${golf.id.replace(/-/g, "").slice(0, 16)}`,
      })

    if (clubError) {
      logger.warn("admin.createGolf", clubError.message)
      // On continue quand même - le golf est créé
    }

    revalidatePath("/admin")
    return { success: true, data: { id: golf.id } }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erreur lors de la création du golf."
    return { success: false, error: msg }
  }
}

/**
 * Crée un compte Manager pour un golf donné.
 * Utilise SUPABASE_SERVICE_ROLE_KEY pour admin.createUser.
 */
export async function createManager(formData: FormData): Promise<ActionResult> {
  const email = formData.get("email") as string | null
  const password = formData.get("password") as string | null
  const golfId = formData.get("golf_id") as string | null
  const displayName = (formData.get("display_name") as string | null)?.trim() || null

  if (!email?.trim()) {
    return { success: false, error: "L'email est requis." }
  }
  if (!password?.trim()) {
    return { success: false, error: "Le mot de passe est requis." }
  }
  if (password.length < 6) {
    return { success: false, error: "Le mot de passe doit contenir au moins 6 caractères." }
  }
  if (!golfId?.trim()) {
    return { success: false, error: "Veuillez sélectionner un golf." }
  }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    return { success: false, error: "Non authentifié." }
  }

  const adminClient = createAdminClient()
  const { data: profile } = await adminClient
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "super-admin") {
    return { success: false, error: "Accès refusé. Réservé au super-admin." }
  }

  try {
    const { data: newUser, error: authError } = await adminClient.auth.admin.createUser({
      email: email.trim(),
      password: password.trim(),
      email_confirm: true,
      user_metadata: { role: "manager" },
    })

    if (authError) {
      if (authError.message.includes("already been registered")) {
        return { success: false, error: "Un compte existe déjà avec cet email." }
      }
      return { success: false, error: authError.message }
    }

    if (!newUser.user?.id) {
      return { success: false, error: "Impossible de créer l'utilisateur." }
    }

    const { error: profileError } = await adminClient
      .from("profiles")
      .insert({
        id: newUser.user.id,
        golf_id: golfId.trim(),
        email: email.trim(),
        role: "manager",
        display_name: displayName || email.trim().split("@")[0],
      })

    if (profileError) {
      return { success: false, error: `Utilisateur créé mais profil en erreur: ${profileError.message}` }
    }

    await insertAuditLog({
      golfId: golfId.trim(),
      userId: user.id,
      type: "manager_created",
      details: { email: email.trim(), new_user_id: newUser.user.id },
    })

    revalidatePath("/admin")
    return { success: true }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Erreur lors de la création du manager."
    return { success: false, error: msg }
  }
}

export async function updateGolf(golfId: string, formData: FormData): Promise<ActionResult> {
  const name = formData.get("name") as string | null
  const slug = formData.get("slug") as string | null
  const whatsappPhoneNumberId = (formData.get("whatsapp_phone_number_id") as string | null)?.trim() || null

  if (!name?.trim()) return { success: false, error: "Le nom est requis." }
  if (!slug?.trim()) return { success: false, error: "Le slug est requis." }

  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "Non authentifié." }

  const admin = createAdminClient()
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "super-admin") return { success: false, error: "Accès refusé." }

  const sanitizedSlug = slug.trim().toLowerCase().replace(/\s+/g, "-").replace(/[^a-z0-9-]/g, "")

  try {
    const { error } = await admin
      .from("golfs")
      .update({ name: name.trim(), slug: sanitizedSlug, whatsapp_phone_number_id: whatsappPhoneNumberId })
      .eq("id", golfId)
    if (error) return { success: false, error: error.message }
    revalidatePath("/admin")
    return { success: true }
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Erreur" }
  }
}

export async function deleteGolf(golfId: string): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "Non authentifié." }

  const admin = createAdminClient()
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "super-admin") return { success: false, error: "Accès refusé." }

  try {
    const { error } = await admin.from("golfs").delete().eq("id", golfId)
    if (error) return { success: false, error: error.message }
    revalidatePath("/admin")
    return { success: true }
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Erreur" }
  }
}

/**
 * Active ou désactive un golf (accès coupé pour tous les managers de ce golf).
 */
export async function setGolfActive(golfId: string, active: boolean): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "Non authentifié." }

  const admin = createAdminClient()
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "super-admin") return { success: false, error: "Accès refusé." }

  try {
    const { data: golf, error } = await admin
      .from("golfs")
      .update({ is_active: active })
      .eq("id", golfId)
      .select("name")
      .single()

    if (error) return { success: false, error: error.message }

    await insertAuditLog({
      golfId,
      userId: user.id,
      type: active ? "golf_activated" : "golf_deactivated",
      details: { golf_name: golf?.name },
    })

    revalidatePath("/admin")
    return { success: true }
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Erreur" }
  }
}

/**
 * Active ou désactive un profil (manager) : plus de connexion possible.
 */
export async function setProfileActive(profileId: string, active: boolean): Promise<ActionResult> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "Non authentifié." }

  const admin = createAdminClient()
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "super-admin") return { success: false, error: "Accès refusé." }

  try {
    const { data: targetProfile } = await admin
      .from("profiles")
      .update({ is_active: active })
      .eq("id", profileId)
      .select("email, golf_id")
      .single()

    if (!targetProfile) return { success: false, error: "Profil non trouvé." }

    await insertAuditLog({
      golfId: targetProfile.golf_id ?? null,
      userId: user.id,
      type: active ? "profile_activated" : "profile_deactivated",
      details: { target_email: targetProfile.email, target_profile_id: profileId },
    })

    revalidatePath("/admin")
    return { success: true }
  } catch (err: unknown) {
    return { success: false, error: err instanceof Error ? err.message : "Erreur" }
  }
}

export type AuditLogRow = {
  id: string
  created_at: string
  golf_id: string | null
  user_id: string | null
  type: string
  details: Record<string, unknown> | null
}

/**
 * Liste les derniers logs d'audit. Réservé au super-admin.
 */
export async function getAuditLogs(limit = 200): Promise<{ success: true; data: AuditLogRow[] } | { success: false; error: string }> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return { success: false, error: "Non authentifié." }

  const admin = createAdminClient()
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "super-admin") return { success: false, error: "Accès refusé." }

  const { data, error } = await admin
    .from("audit_logs")
    .select("id, created_at, golf_id, user_id, type, details")
    .order("created_at", { ascending: false })
    .limit(limit)

  if (error) return { success: false, error: error.message }
  return { success: true, data: (data ?? []) as AuditLogRow[] }
}
