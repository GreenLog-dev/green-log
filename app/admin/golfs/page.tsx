import { Suspense } from "react"
import { createAdminClient } from "@/lib/supabase/admin"
import { GolfsPage } from "@/components/admin/golfs-page"

export default async function AdminGolfsPage() {
  const admin = createAdminClient()

  const [golfsRes, clubsRes] = await Promise.all([
    admin.from("golfs").select("id, name, slug, created_at, whatsapp_phone_number_id, is_active").order("name", { ascending: true }),
    admin.from("clubs").select("id, golf_id"),
  ])

  const golfs = golfsRes.data ?? []
  const clubs = clubsRes.data ?? []
  const clubsByGolf = clubs.reduce<Record<string, number>>((acc, c) => {
    const gid = c.golf_id ?? "none"
    acc[gid] = (acc[gid] ?? 0) + 1
    return acc
  }, {})

  return (
    <Suspense fallback={<div className="p-8 text-slate-400">Chargement...</div>}>
      <GolfsPage golfs={golfs} clubsByGolf={clubsByGolf} />
    </Suspense>
  )
}
