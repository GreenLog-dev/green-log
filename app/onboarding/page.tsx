import { redirect } from "next/navigation"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"
import { OnboardingWizard } from "@/components/onboarding/onboarding-wizard"

export default async function OnboardingPage() {
  const supabase = await createClient()
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) {
    redirect("/login")
  }

  const admin = createAdminClient()
  const { data: profile } = await admin
    .from("profiles")
    .select("role, golf_id")
    .eq("id", user.id)
    .single()

  if (profile?.role !== "manager" || !profile.golf_id) {
    redirect("/")
  }

  const { data: clubs } = await admin
    .from("clubs")
    .select("id, nom")
    .eq("golf_id", profile.golf_id)
    .limit(1)
  const club = clubs?.[0]

  if (!club) {
    redirect("/")
  }

  const { data: golf } = await admin
    .from("golfs")
    .select("name")
    .eq("id", profile.golf_id)
    .single()

  // Ne pas rediriger en fonction du nombre de pôles : l'utilisateur doit pouvoir
  // continuer l'onboarding (parcours, catégories, lieux, équipe) même après avoir
  // ajouté des pôles. La redirection vers / se fait uniquement au clic sur "Terminer".

  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-emerald-50/30 to-slate-50">
      <OnboardingWizard
        clubId={club.id}
        golfName={golf?.name ?? "Votre golf"}
      />
    </div>
  )
}
