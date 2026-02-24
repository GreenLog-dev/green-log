import Link from "next/link"
import { ShieldOff } from "lucide-react"
import { logout } from "@/lib/actions/logout"
import { Button } from "@/components/ui/button"
import { Logo } from "@/components/Logo"

export default function CompteSuspenduPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#0f172a] px-4">
      <Link href="/login" className="mb-8">
        <Logo className="scale-90" />
      </Link>
      <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-slate-800/50 p-8 text-center shadow-xl">
        <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-amber-500/20">
          <ShieldOff className="h-7 w-7 text-amber-400" />
        </div>
        <h1 className="text-xl font-semibold text-white">Compte désactivé</h1>
        <p className="mt-2 text-slate-400">
          L&apos;accès à votre espace a été suspendu. Pour toute question, contactez l&apos;administrateur GreenLog.
        </p>
        <form action={logout} className="mt-6">
          <Button
            type="submit"
            variant="outline"
            className="w-full border-slate-600 text-slate-200 hover:bg-slate-700 hover:text-white"
          >
            Se déconnecter
          </Button>
        </form>
        <p className="mt-6 text-center text-xs text-slate-500">
          <Link href="/legal/cgu" className="text-slate-400 hover:text-white">CGU</Link>
          {" · "}
          <Link href="/legal/confidentialite" className="text-slate-400 hover:text-white">Confidentialité</Link>
        </p>
      </div>
    </div>
  )
}
