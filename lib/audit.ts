import { createAdminClient } from "@/lib/supabase/admin"

export type AuditLogType =
  | "golf_created"
  | "golf_updated"
  | "golf_activated"
  | "golf_deactivated"
  | "manager_created"
  | "profile_activated"
  | "profile_deactivated"
  | "incident_created"
  | "incident_assigned"
  | "incident_status_changed"
  | "whatsapp_signalement"
  | "onboarding_completed"
  | "login"

/**
 * Insère une entrée dans le journal d'audit. Utilise le client admin (bypass RLS).
 * Ne pas appeler depuis le client : réservé aux Server Actions et API routes.
 */
export async function insertAuditLog(params: {
  golfId: string | null
  userId?: string | null
  type: AuditLogType
  details?: Record<string, unknown>
}): Promise<void> {
  try {
    const admin = createAdminClient()
    await admin.from("audit_logs").insert({
      golf_id: params.golfId || null,
      user_id: params.userId || null,
      type: params.type,
      details: params.details ?? null,
    })
  } catch {
    // Ne pas faire échouer l'action métier si l'audit échoue
  }
}
