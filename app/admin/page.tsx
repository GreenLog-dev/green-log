import { createAdminClient } from "@/lib/supabase/admin"
import { AdminOverview } from "@/components/admin/admin-overview"

export default async function AdminOverviewPage() {
  const admin = createAdminClient()

  const [golfsRes, managersRes, clubsRes, incidentsRes, golfsCountRes] = await Promise.all([
    admin.from("golfs").select("id, name, slug, created_at, is_active").order("created_at", { ascending: false }).limit(10),
    admin.from("profiles").select("id").eq("role", "manager"),
    admin.from("clubs").select("id, golf_id"),
    admin.from("incidents").select("id, golf_id, status, is_active").eq("is_active", true),
    admin.from("golfs").select("id", { count: "exact", head: true }),
  ])

  const golfs = golfsRes.data ?? []
  const managersCount = managersRes.data?.length ?? 0
  const totalGolfs = golfsCountRes.count ?? golfs.length
  const clubs = clubsRes.data ?? []
  const incidents = incidentsRes.data ?? []

  const clubsByGolf = clubs.reduce<Record<string, number>>((acc, c) => {
    const gid = c.golf_id ?? "none"
    acc[gid] = (acc[gid] ?? 0) + 1
    return acc
  }, {})

  const incidentsByGolf = incidents.reduce<Record<string, number>>((acc, i) => {
    const gid = i.golf_id ?? "none"
    acc[gid] = (acc[gid] ?? 0) + 1
    return acc
  }, {})

  const openStatuses = ["OPEN", "Open", "IN_PROGRESS", "In_Progress", "WAITING_PARTS"]
  const openIncidentsCount = incidents.filter((i) => openStatuses.includes(i.status ?? "")).length

  return (
    <AdminOverview
      golfs={golfs}
      totalGolfs={totalGolfs}
      totalManagers={managersCount}
      totalClubs={clubs.length}
      openIncidents={openIncidentsCount}
      clubsByGolf={clubsByGolf}
      incidentsByGolf={incidentsByGolf}
    />
  )
}
