"use client"

import { useMemo, useState } from "react"
import { motion } from "framer-motion"
import { Input } from "@/components/ui/input"
import { Search, FileText, AlertCircle } from "lucide-react"
import type { AuditLogRow } from "@/lib/actions/admin-actions"

const TYPE_LABELS: Record<string, string> = {
  golf_created: "Golf créé",
  golf_updated: "Golf modifié",
  golf_activated: "Golf activé",
  golf_deactivated: "Golf désactivé",
  manager_created: "Manager créé",
  profile_activated: "Manager activé",
  profile_deactivated: "Manager désactivé",
  incident_created: "Incident créé",
  incident_assigned: "Incident assigné",
  incident_status_changed: "Statut incident",
  whatsapp_signalement: "Signalement WhatsApp",
  onboarding_completed: "Onboarding terminé",
  login: "Connexion",
}

function formatDate(iso: string) {
  const d = new Date(iso)
  return d.toLocaleString("fr-FR", {
    dateStyle: "short",
    timeStyle: "medium",
  })
}

interface LogsPageProps {
  logs: AuditLogRow[]
  error: string | null
}

export function LogsPage({ logs, error }: LogsPageProps) {
  const [search, setSearch] = useState("")

  const filtered = useMemo(() => {
    if (!search.trim()) return logs
    const q = search.toLowerCase().trim()
    return logs.filter(
      (log) =>
        (TYPE_LABELS[log.type] ?? log.type).toLowerCase().includes(q) ||
        log.type.toLowerCase().includes(q) ||
        (log.details && JSON.stringify(log.details).toLowerCase().includes(q))
    )
  }, [logs, search])

  if (error) {
    return (
      <div className="flex min-h-[40vh] items-center justify-center p-8">
        <div className="flex items-center gap-2 rounded-lg border border-red-800/50 bg-red-950/30 px-4 py-3 text-red-400">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <p>{error}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Journal d&apos;activité</h1>
            <p className="mt-1 text-slate-400">{logs.length} événement(s)</p>
          </div>
        </div>

        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              placeholder="Filtrer par type ou détails..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="border-slate-700 bg-slate-900 pl-10 text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/50">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/50">
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Date
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Type
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Détails
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={3} className="px-6 py-12 text-center text-slate-500">
                      {search ? "Aucun résultat" : "Aucun événement"}
                    </td>
                  </tr>
                ) : (
                  filtered.map((log) => (
                    <motion.tr
                      key={log.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="transition-colors hover:bg-slate-800/30"
                    >
                      <td className="whitespace-nowrap px-6 py-4 text-sm text-slate-400">
                        {formatDate(log.created_at)}
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-2 rounded-md bg-slate-800 px-2 py-1 text-sm font-medium text-slate-300">
                          <FileText className="h-3.5 w-3.5" />
                          {TYPE_LABELS[log.type] ?? log.type}
                        </span>
                      </td>
                      <td className="max-w-md px-6 py-4">
                        {log.details && Object.keys(log.details).length > 0 ? (
                          <pre className="overflow-x-auto rounded bg-slate-800/80 p-2 text-xs text-slate-400">
                            {JSON.stringify(log.details, null, 0)}
                          </pre>
                        ) : (
                          <span className="text-slate-500">—</span>
                        )}
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  )
}
