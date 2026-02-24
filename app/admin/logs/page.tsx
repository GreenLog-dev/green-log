import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getAuditLogs } from "@/lib/actions/admin-actions"
import { LogsPage } from "@/components/admin/logs-page"

export default async function AdminLogsPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect("/login")

  const admin = createAdminClient()
  const { data: profile } = await admin.from("profiles").select("role").eq("id", user.id).single()
  if (profile?.role !== "super-admin") redirect("/admin")

  const result = await getAuditLogs(200)
  const logs = result.success ? result.data : []

  return <LogsPage logs={logs} error={result.success ? null : result.error} />
}
