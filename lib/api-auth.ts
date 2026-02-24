import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"

export type ApiUserContext = {
  userId: string
  role: "super-admin" | "manager"
  golfId: string | null
}

/**
 * Vérifie l'auth et retourne le contexte utilisateur pour les API routes.
 * Utilise le client admin pour contourner RLS lors de la lecture du profil.
 */
export async function getApiUserContext(): Promise<
  { user: ApiUserContext } | { error: Response }
> {
  const supabase = await createClient()
  const { data: { user: authUser } } = await supabase.auth.getUser()

  if (!authUser) {
    return {
      error: new Response(
        JSON.stringify({ error: "Non authentifié" }),
        { status: 401, headers: { "Content-Type": "application/json" } }
      ),
    }
  }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from("profiles")
    .select("role, golf_id, is_active")
    .eq("id", authUser.id)
    .single()

  if (!profile) {
    return {
      error: new Response(
        JSON.stringify({ error: "Profil non trouvé" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      ),
    }
  }

  if (profile.is_active === false) {
    return {
      error: new Response(
        JSON.stringify({ error: "Compte suspendu" }),
        { status: 403, headers: { "Content-Type": "application/json" } }
      ),
    }
  }

  if (profile.role === "manager" && profile.golf_id) {
    const { data: golf } = await admin
      .from("golfs")
      .select("is_active")
      .eq("id", profile.golf_id)
      .single()
    if (golf && golf.is_active === false) {
      return {
        error: new Response(
          JSON.stringify({ error: "Accès au golf désactivé" }),
          { status: 403, headers: { "Content-Type": "application/json" } }
        ),
      }
    }
  }

  return {
    user: {
      userId: authUser.id,
      role: profile.role as "super-admin" | "manager",
      golfId: profile.golf_id,
    },
  }
}
