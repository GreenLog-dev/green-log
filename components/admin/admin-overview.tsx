"use client"

import Link from "next/link"
import { Flag, Users, Building2, AlertCircle, ChevronRight, Plus } from "lucide-react"
import type { Golf } from "@/lib/types"

interface AdminOverviewProps {
  golfs: (Pick<Golf, "id" | "name" | "slug" | "created_at"> & { is_active?: boolean })[]
  totalGolfs: number
  totalManagers: number
  totalClubs: number
  openIncidents: number
  clubsByGolf: Record<string, number>
  incidentsByGolf: Record<string, number>
}

export function AdminOverview({
  golfs,
  totalGolfs,
  totalManagers,
  totalClubs,
  openIncidents,
  clubsByGolf,
  incidentsByGolf,
}: AdminOverviewProps) {
  return (
    <div className="min-h-screen p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Vue d'ensemble</h1>
            <p className="mt-1 text-slate-400">Tableau de bord de la plateforme GreenLog</p>
          </div>
          <Link
            href="/admin/golfs?action=new"
            className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-emerald-700"
          >
            <Plus className="h-4 w-4" />
            Nouveau golf
          </Link>
        </div>

        {/* Stats cards */}
        <div className="mb-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <StatCard
            icon={Flag}
            label="Golfs"
            value={totalGolfs}
            href="/admin/golfs"
            accent="emerald"
          />
          <StatCard
            icon={Users}
            label="Managers"
            value={totalManagers}
            href="/admin/managers"
            accent="blue"
          />
          <StatCard
            icon={Building2}
            label="Clubs"
            value={totalClubs}
            accent="slate"
          />
          <StatCard
            icon={AlertCircle}
            label="Incidents ouverts"
            value={openIncidents}
            accent={openIncidents > 0 ? "amber" : "slate"}
          />
        </div>

        {/* Derniers golfs */}
        <div className="rounded-xl border border-slate-800 bg-slate-900/50">
          <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
            <h2 className="font-semibold text-white">Derniers golfs</h2>
            <Link
              href="/admin/golfs"
              className="text-sm text-emerald-400 hover:text-emerald-300"
            >
              Voir tout →
            </Link>
          </div>
          <div className="divide-y divide-slate-800">
            {golfs.length === 0 ? (
              <div className="px-6 py-12 text-center text-slate-500">
                Aucun golf.{" "}
                <Link href="/admin/golfs?action=new" className="text-emerald-400 hover:underline">
                  Créer le premier
                </Link>
              </div>
            ) : (
              golfs.map((g) => (
                <Link
                  key={g.id}
                  href={`/admin/golfs?highlight=${g.id}`}
                  className="flex items-center justify-between px-6 py-4 transition-colors hover:bg-slate-800/50"
                >
                  <div className="flex items-center gap-4">
                    <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-slate-800">
                      <Flag className="h-5 w-5 text-emerald-400" />
                    </div>
                    <div>
                      <p className="font-medium text-white">{g.name}</p>
                      <p className="text-sm text-slate-500">
                        {clubsByGolf[g.id] ?? 0} club(s) · {(incidentsByGolf[g.id] ?? 0)} incident(s)
                        {(g as { is_active?: boolean }).is_active === false && (
                          <span className="ml-2 rounded bg-amber-500/20 px-1.5 py-0.5 text-xs text-amber-400">
                            Désactivé
                          </span>
                        )}
                      </p>
                    </div>
                  </div>
                  <ChevronRight className="h-5 w-5 text-slate-500" />
                </Link>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

function StatCard({
  icon: Icon,
  label,
  value,
  href,
  accent = "slate",
}: {
  icon: React.ComponentType<{ className?: string }>
  label: string
  value: number
  href?: string
  accent?: "emerald" | "blue" | "amber" | "slate"
}) {
  const colors = {
    emerald: "border-emerald-800/50 bg-emerald-950/30 text-emerald-400",
    blue: "border-blue-800/50 bg-blue-950/30 text-blue-400",
    amber: "border-amber-800/50 bg-amber-950/30 text-amber-400",
    slate: "border-slate-800 bg-slate-900/50 text-slate-400",
  }
  const content = (
    <div className={`rounded-xl border p-6 ${colors[accent]}`}>
      <div className="flex items-center justify-between">
        <Icon className="h-6 w-6" />
        {href && (
          <ChevronRight className="h-5 w-5 opacity-50" />
        )}
      </div>
      <p className="mt-4 text-3xl font-bold text-white">{value}</p>
      <p className="mt-1 text-sm opacity-80">{label}</p>
    </div>
  )
  if (href) {
    return <Link href={href} className="block transition-opacity hover:opacity-90">{content}</Link>
  }
  return content
}
