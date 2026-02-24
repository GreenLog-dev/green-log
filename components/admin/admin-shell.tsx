"use client"

import Link from "next/link"
import { usePathname } from "next/navigation"
import { Button } from "@/components/ui/button"
import { LogOut, Flag, Users, LayoutDashboard, Settings, ScrollText } from "lucide-react"
import { Logo } from "@/components/Logo"
import { logout } from "@/lib/actions/logout"
import { cn } from "@/lib/utils"

export function AdminShell({
  children,
  userEmail,
}: {
  children: React.ReactNode
  userEmail: string
}) {
  const pathname = usePathname()

  const navItems = [
    { href: "/admin", label: "Vue d'ensemble", icon: LayoutDashboard },
    { href: "/admin/golfs", label: "Golfs", icon: Flag },
    { href: "/admin/managers", label: "Managers", icon: Users },
    { href: "/admin/logs", label: "Journal d'activité", icon: ScrollText },
    { href: "/admin/parametres", label: "Paramètres", icon: Settings },
  ]

  return (
    <div className="flex min-h-screen bg-slate-950">
      <aside className="fixed left-0 top-0 z-40 flex h-screen w-64 flex-col border-r border-slate-800 bg-slate-900">
        <Link href="/admin" className="flex h-16 items-center border-b border-slate-800 px-6 gap-2">
          <Logo className="scale-90" />
        </Link>
        <nav className="flex-1 space-y-0.5 p-4">
          {navItems.map((item) => {
            const isActive = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href))
            const Icon = item.icon
            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-medium transition-colors",
                  isActive
                    ? "bg-emerald-600/20 text-emerald-400"
                    : "text-slate-400 hover:bg-slate-800 hover:text-white"
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                {item.label}
              </Link>
            )
          })}
        </nav>
        <div className="border-t border-slate-800 p-4">
          <p className="truncate text-xs text-slate-500">{userEmail}</p>
          <form action={logout} className="mt-2">
            <Button
              type="submit"
              variant="ghost"
              size="sm"
              className="w-full justify-start text-slate-400 hover:text-white"
            >
              <LogOut className="mr-2 h-4 w-4" />
              Déconnexion
            </Button>
          </form>
        </div>
      </aside>
      <main className="flex-1 pl-64">{children}</main>
    </div>
  )
}
