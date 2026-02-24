"use client"

import { usePathname, useRouter } from "next/navigation"
import { useEffect } from "react"
import { AdminShell } from "./admin-shell"

export function AdminLayoutClient({
  children,
  isSuperAdmin,
  userEmail,
}: {
  children: React.ReactNode
  isSuperAdmin: boolean
  userEmail: string
}) {
  const pathname = usePathname()
  const router = useRouter()
  const isAdminArea = pathname === "/admin" || pathname === "/admin/" || pathname.startsWith("/admin/")
  const isManagerAllowedPath =
    pathname === "/admin/configuration" || pathname.startsWith("/admin/configuration/") ||
    pathname === "/admin/settings" || pathname.startsWith("/admin/settings/")

  useEffect(() => {
    if (!isSuperAdmin && isAdminArea && !isManagerAllowedPath) {
      router.replace("/")
    }
  }, [isSuperAdmin, isAdminArea, isManagerAllowedPath, router])

  if (!isSuperAdmin && isAdminArea && !isManagerAllowedPath) {
    return null
  }

  if (isSuperAdmin && isAdminArea) {
    return (
      <div className="min-h-screen bg-slate-950">
        <AdminShell userEmail={userEmail}>
          {children}
        </AdminShell>
      </div>
    )
  }

  return <>{children}</>
}
