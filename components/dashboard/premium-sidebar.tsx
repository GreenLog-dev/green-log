"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Home, Settings, LogOut, User, FileText, Plus } from "lucide-react"
import { cn } from "@/lib/utils"
import { Logo } from "@/components/Logo"
import { Button } from "@/components/ui/button"
import { useDynamicPoles } from "./dynamic-sidebar-navigation"
import { useUserContext } from "@/lib/user-context"
import { logout } from "@/lib/actions/logout"

const SHOW_NEW_INCIDENT_BUTTON = false

type NavItem = { name: string; href: string; icon: typeof Home }
const getStaticNavigation = (isSuperAdmin: boolean): NavItem[] => [
  { name: "Accueil", href: "/", icon: Home },
  isSuperAdmin
    ? { name: "Administration", href: "/admin", icon: Settings }
    : { name: "Configuration", href: "/admin/configuration", icon: Settings },
]

interface PremiumSidebarProps {
  newIncidentsCount?: number
  onExportClick?: () => void
  onNewIncidentClick?: () => void
}

export function PremiumSidebar({ newIncidentsCount = 0, onExportClick, onNewIncidentClick }: PremiumSidebarProps) {
  const pathname = usePathname()
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? ""
  const [clubLogoUrl, setClubLogoUrl] = useState<string | null>(null)
  const { poles: dynamicPoles, loading: polesLoading } = useDynamicPoles(clubId)

  useEffect(() => {
    if (!clubId) {
      setClubLogoUrl(null)
      return
    }

    let cancelled = false
    fetch(`/api/clubs?id=${encodeURIComponent(clubId)}`)
      .then(async (r) => {
        if (!r.ok) return null
        return r.json()
      })
      .then((d) => {
        if (cancelled) return
        setClubLogoUrl(d?.logo ? String(d.logo) : null)
      })
      .catch(() => {
        if (cancelled) return
        setClubLogoUrl(null)
      })

    return () => {
      cancelled = true
    }
  }, [clubId])

  return (
    <div className="fixed left-0 top-0 z-40 hidden lg:flex h-screen w-64 flex-col bg-[#0F172A]">
      {/* Logo Section */}
      <div className="flex items-center justify-center w-full py-6 px-6">
        <Link href="/" className="flex items-center justify-center w-full transition-opacity duration-200 hover:opacity-90">
          <Logo className="w-full max-w-[140px]" />
        </Link>
      </div>

      {/* Navigation */}
      <nav className="flex-1 space-y-1 px-3 py-4 overflow-y-auto">
        {/* Bouton Nouveau Signalement (masqué temporairement) */}
        {onNewIncidentClick && SHOW_NEW_INCIDENT_BUTTON && (
          <button
            onClick={onNewIncidentClick}
            className="group relative flex w-full items-center gap-2.5 rounded-2xl bg-white/5 px-3 py-2.5 text-sm font-semibold tracking-tight text-white shadow-sm transition-all duration-300 hover:bg-white/8 hover:scale-[1.02] mb-3"
          >
            <Plus className="h-4 w-4 stroke-[1.5]" />
            <span className="flex-1 text-left">Nouveau Signalement</span>
          </button>
        )}
        
        {/* Bouton Export - action secondaire, jamais en surbrillance */}
        {onExportClick && (
          <button
            onClick={onExportClick}
            className="group relative flex w-full items-center gap-2.5 rounded-2xl px-3 py-2.5 text-sm font-semibold tracking-tight text-slate-300/90 transition-all duration-300 hover:bg-white/5 hover:text-white hover:scale-[1.02] mb-3"
          >
            <FileText className="h-4 w-4 stroke-[1.5]" />
            <span className="flex-1 text-left">Exporter</span>
          </button>
        )}
        
        {/* Navigation statique (Accueil) */}
        {getStaticNavigation(userContext?.role === "super-admin").slice(0, 1).map((item) => {
          const isActive = pathname === item.href
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-all duration-300 ease-out hover:scale-[1.02]",
                isActive
                  ? "text-white bg-white/6 shadow-sm"
                  : "text-slate-300/80 hover:bg-white/5 hover:text-white"
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute left-0 inset-y-1 w-1 rounded-r-full bg-emerald-500"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <item.icon className={cn(
                "h-4 w-4 stroke-[1.5] relative z-[1] transition-colors duration-300",
                isActive ? "text-white" : "text-slate-400"
              )} />
              <span className={cn(
                "flex-1 font-medium relative z-[1] transition-all duration-300",
                isActive && "font-semibold"
              )}>
                {item.name}
              </span>
            </Link>
          )
        })}

        {/* Séparateur */}
        {!polesLoading && dynamicPoles.length > 0 && (
          <div className="px-3 py-2">
            <div className="h-px bg-slate-700/50"></div>
          </div>
        )}

        {/* Navigation dynamique (Pôles) */}
        {!polesLoading && dynamicPoles.map((pole) => {
          const toSlugKey = (s: string) =>
            s
              .toLowerCase()
              .normalize("NFD")
              .replace(/[\u0300-\u036f]/g, "")
              .replace(/[\s_]+/g, "-")
              .replace(/-+/g, "-")
              .replace(/^-|-$/g, "")
          const pathSlug = pathname?.replace(/^\/department\//, "") || ""
          const decodedPathSlug = decodeURIComponent(pathSlug)
          const pathKey = toSlugKey(decodedPathSlug)
          const poleKey = toSlugKey(pole.pole)
          const labelKey = toSlugKey(pole.label)
          const isActive =
            pathname?.startsWith("/department/") &&
            (pathKey === poleKey || pathKey === labelKey)
          const Icon = pole.icon
          
          return (
            <Link
              key={pole.pole}
              href={pole.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-all duration-300 ease-out hover:scale-[1.02]",
                isActive
                  ? "text-white bg-white/6 shadow-sm"
                  : "text-slate-300/80 hover:bg-white/5 hover:text-white"
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute left-0 inset-y-1 w-1 rounded-r-full bg-emerald-500"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <Icon className={cn(
                "h-4 w-4 stroke-[1.5] relative z-[1] transition-colors duration-300",
                isActive ? "text-white" : "text-slate-400"
              )} />
              <span className={cn(
                "flex-1 font-medium relative z-[1] transition-all duration-300",
                isActive && "font-semibold"
              )}>
                {pole.label}
              </span>
              {pole.incidentCount && pole.incidentCount > 0 && (
                <span className={cn(
                  "text-xs px-2 py-0.5 rounded-full relative z-[1] shadow-sm transition-all duration-300",
                  isActive ? "bg-white/10 text-white" : "bg-white/8 text-slate-200"
                )}>
                  {pole.incidentCount}
                </span>
              )}
            </Link>
          )
        })}

        {/* Navigation statique (Configuration/Administration) */}
        {getStaticNavigation(userContext?.role === "super-admin")
          .slice(1)
          .map((item) => {
          const isActive =
            item.href === "/admin/configuration"
              ? pathname === "/admin/configuration" || pathname?.startsWith("/admin/configuration/")
              : pathname === "/admin" || (pathname?.startsWith("/admin/") && !pathname?.startsWith("/admin/configuration") && !pathname?.startsWith("/admin/settings"))
          return (
            <Link
              key={item.name}
              href={item.href}
              className={cn(
                "group relative flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm transition-all duration-300 ease-out hover:scale-[1.02] mt-2",
                isActive
                  ? "text-white bg-white/6 shadow-sm"
                  : "text-slate-300/80 hover:bg-white/5 hover:text-white"
              )}
            >
              {isActive && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute left-0 inset-y-1 w-1 rounded-r-full bg-emerald-500"
                  transition={{ type: "spring", stiffness: 400, damping: 30 }}
                />
              )}
              <item.icon className={cn(
                "h-4 w-4 stroke-[1.5] relative z-[1] transition-colors duration-300",
                isActive ? "text-white" : "text-slate-400"
              )} />
              <span className={cn(
                "flex-1 font-medium relative z-[1] transition-all duration-300",
                isActive && "font-semibold"
              )}>
                {item.name}
              </span>
            </Link>
          )
        })}
      </nav>

      {/* Footer - Profil */}
      <div className="p-4 mt-auto">
        <div className="flex items-center gap-3 mb-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-full overflow-hidden border border-white/15 bg-white/90 shadow-sm ring-1 ring-white/10">
            {clubLogoUrl ? (
              <img
                src={clubLogoUrl}
                alt="Logo du club"
                className="h-full w-full object-contain p-1"
                loading="lazy"
                referrerPolicy="no-referrer"
              />
            ) : (
              <User className="h-5 w-5 text-slate-400" />
            )}
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-white truncate">
              {userContext?.displayName ??
                (userContext?.role === "super-admin" ? "Super Admin" : userContext?.golfName ?? "Utilisateur")}
            </p>
            <p className="text-xs text-slate-500 truncate">
              {userContext?.role === "super-admin" ? "Super Admin" : "Manager"}
            </p>
          </div>
        </div>
        <Link
          href="/admin/settings"
          className={cn(
            "mb-2 flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm transition-colors duration-200",
            pathname === "/admin/settings"
              ? "bg-slate-800/40 text-white"
              : "text-slate-300 hover:bg-slate-800/40 hover:text-white"
          )}
        >
          <Settings className="h-4 w-4" />
          Paramètres
        </Link>
        <form action={logout}>
          <Button
            type="submit"
            variant="ghost"
            size="sm"
            className="w-full justify-start text-slate-400 hover:text-white hover:bg-slate-800/30 transition-colors duration-200"
          >
            <LogOut className="mr-2 h-4 w-4" />
            Déconnexion
          </Button>
        </form>
      </div>
    </div>
  )
}
