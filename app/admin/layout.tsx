import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { AdminLayoutClient } from "@/components/admin/admin-layout-client"

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()

  if (!user) redirect("/login")

  // Utiliser admin client pour lire le rôle (contourne RLS, évite les erreurs)
  const admin = createAdminClient()
  const { data: profile } = await admin
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .single()

  const isSuperAdmin = profile?.role === "super-admin"

  return (
    <AdminLayoutClient
      isSuperAdmin={!!isSuperAdmin}
      userEmail={user.email ?? ""}
    >
      {children}
    </AdminLayoutClient>
  )
}
