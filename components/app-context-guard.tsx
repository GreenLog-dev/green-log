"use client"

import { useUserContextState } from "@/lib/user-context"
import { LoadingScreen } from "@/components/loading-screen"
import { AlertCircle } from "lucide-react"
import { logout } from "@/lib/actions/logout"
import Link from "next/link"

/**
 * Affiche un message d'erreur plein écran quand le profil est incomplet
 * (ex: manager sans golf_id assigné)
 */
export function AppContextGuard({ children }: { children: React.ReactNode }) {
  const state = useUserContextState()

  if (state.status === "loading") {
    return <LoadingScreen message="Chargement..." />
  }

  if (state.status === "error") {
    const isUnauthed = state.message === "Non authentifié"
    const isIncomplete = state.message === "Profil incomplet"

    return (
      <div className="flex min-h-screen items-center justify-center bg-[#0F172A]">
        <div className="mx-4 max-w-md rounded-xl border border-slate-700 bg-slate-800/50 p-8 text-center">
          <AlertCircle className="mx-auto mb-4 h-12 w-12 text-amber-500" />
          <h1 className="text-xl font-semibold text-white">
            {isUnauthed ? "Connexion requise" : "Profil incomplet"}
          </h1>
          <p className="mt-2 text-slate-400">
            {isUnauthed
              ? "Vous n’êtes pas connecté. Connectez-vous pour accéder à votre espace."
              : isIncomplete
              ? "Votre compte n'est pas encore associé à un golf. Contactez le super-administrateur pour qu'il vous assigne un golf."
              : state.message}
          </p>

          <div className="mt-6 flex items-center justify-center gap-3">
            {isUnauthed ? (
              <Link
                href="/login"
                className="rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
              >
                Aller à la connexion
              </Link>
            ) : null}
            <form action={logout}>
              <button
                type="submit"
                className="rounded-lg bg-slate-700 px-4 py-2 text-sm font-medium text-white hover:bg-slate-600"
              >
                Se déconnecter
              </button>
            </form>
          </div>
        </div>
      </div>
    )
  }

  return <>{children}</>
}
