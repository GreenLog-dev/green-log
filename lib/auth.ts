import { createClient } from "@/lib/supabase/server"
import type { Profile } from "@/lib/types"

/**
 * Récupère le profil de l'utilisateur connecté (role, golf_id).
 * Retourne null si non authentifié ou profil inexistant.
 */
export async function getCurrentProfile(): Promise<Profile | null> {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) return null

  const { data: profile, error } = await supabase
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .single()

  if (error || !profile) return null
  return profile as Profile
}

/**
 * Vérifie si l'utilisateur est super-admin.
 */
export async function isSuperAdmin(): Promise<boolean> {
  const profile = await getCurrentProfile()
  return profile?.role === "super-admin"
}
