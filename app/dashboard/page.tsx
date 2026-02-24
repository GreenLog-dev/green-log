import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { DashboardClient } from "@/components/dashboard/dashboard-client"

export default async function DashboardPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) {
    redirect("/login")
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, golf_id")
    .eq("id", user.id)
    .single()

  let golfName = "Vision Globale du Domaine"
  let golfId: string | null = null

  if (profile?.role === "manager" && profile.golf_id) {
    golfId = profile.golf_id
    const { data: golf } = await supabase
      .from("golfs")
      .select("name")
      .eq("id", profile.golf_id)
      .single()
    golfName = golf?.name ?? golfName
  }

  return (
    <DashboardClient
      golfName={golfName}
      golfId={golfId}
    />
  )
}
