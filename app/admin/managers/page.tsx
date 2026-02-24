import { createAdminClient } from "@/lib/supabase/admin"
import { ManagersPage } from "@/components/admin/managers-page"

export default async function AdminManagersPage() {
  const admin = createAdminClient()

  const [managersRes, golfsRes] = await Promise.all([
    admin.from("profiles").select("id, email, role, golf_id, is_active").eq("role", "manager").order("email"),
    admin.from("golfs").select("id, name").order("name"),
  ])

  const managers = managersRes.data ?? []
  const golfs = golfsRes.data ?? []

  return <ManagersPage managers={managers} golfs={golfs} />
}
