"use client"

import React, { createContext, useContext, useEffect, useState } from "react"
import { useSearchParams } from "next/navigation"

export type UserContextType = {
  role: string
  golfId: string | null
  golfName: string | null
  displayName: string | null
  defaultClubId: string | null
  defaultGolfId: string | null
  clubs: { id: string; nom: string; golf_id: string }[]
  golfs: { id: string; name: string; slug: string }[]
}

export type UserContextState = 
  | { status: "loading" }
  | { status: "ready"; context: UserContextType }
  | { status: "error"; message: string }

const UserContext = createContext<UserContextState>({ status: "loading" })

export function UserContextProvider({ children }: { children: React.ReactNode }) {
  const searchParams = useSearchParams()
  const golfIdFromUrl = searchParams.get("golf_id")
  const [state, setState] = useState<UserContextState>({ status: "loading" })

  useEffect(() => {
    const url = golfIdFromUrl ? `/api/me?golf_id=${golfIdFromUrl}` : "/api/me"

    let cancelled = false
    const attempt = async (tryNo: number) => {
      try {
        const r = await fetch(url, { cache: "no-store" })
        const data = await r.json().catch(() => ({}))
        if (cancelled) return

        if (r.ok) {
          setState({ status: "ready", context: data })
          return
        }

        // Petit délai + retry: parfois le cookie/session n'est pas encore propagé juste après login
        if (r.status === 401 && tryNo < 2) {
          setState({ status: "loading" })
          window.setTimeout(() => attempt(tryNo + 1), 350)
          return
        }

        setState({ status: "error", message: data?.error || "Erreur de chargement" })
      } catch {
        if (cancelled) return
        setState({ status: "error", message: "Erreur de chargement" })
      }
    }

    attempt(1)
    return () => {
      cancelled = true
    }
  }, [golfIdFromUrl])

  return (
    <UserContext.Provider value={state}>
      {children}
    </UserContext.Provider>
  )
}

/** Contexte utilisateur (null si loading ou error) */
export function useUserContext(): UserContextType | null {
  const state = useContext(UserContext)
  return state.status === "ready" ? state.context : null
}

/** État complet du contexte (loading, ready, error) */
export function useUserContextState(): UserContextState {
  return useContext(UserContext)
}
