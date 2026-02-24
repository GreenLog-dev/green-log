"use client"

import { useEffect, useState, useMemo } from "react"
import { motion } from "framer-motion"
import { PremiumSidebar } from "@/components/dashboard/premium-sidebar"
import { useUserContext } from "@/lib/user-context"
import { HeaderWithWeather } from "@/components/dashboard/header-with-weather"
import { Skeleton } from "@/components/ui/skeleton"
import { Dumbbell, Coffee, Wrench, Building2, CheckCircle2, AlertCircle, TrendingUp } from "lucide-react"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Incident } from "@/lib/types"
import { NewIncidentModal } from "@/components/dashboard/new-incident-modal"
import { ExportModal } from "@/components/dashboard/export-modal"
import { Course } from "@/lib/types"

type PoleKey = "SPORTIF" | "HOSPITALITY" | "TECHNIQUE" | "INFRASTRUCTURE"

interface PoleStats {
  pole: PoleKey
  totalOpen: number
  highPriority: number
  critical: number
  status: "healthy" | "warning" | "critical"
}

const POLE_CONFIG: Record<
  PoleKey,
  { label: string; icon: React.ComponentType<{ className?: string }>; color: string; bgColor: string }
> = {
  SPORTIF: {
    label: "Sportif",
    icon: Dumbbell,
    color: "text-emerald-600",
    bgColor: "bg-emerald-50",
  },
  HOSPITALITY: {
    label: "Hospitalité",
    icon: Coffee,
    color: "text-amber-600",
    bgColor: "bg-amber-50",
  },
  TECHNIQUE: {
    label: "Technique",
    icon: Wrench,
    color: "text-blue-600",
    bgColor: "bg-blue-50",
  },
  INFRASTRUCTURE: {
    label: "Infrastructure",
    icon: Building2,
    color: "text-slate-600",
    bgColor: "bg-slate-50",
  },
}

const SHOW_NEW_INCIDENT_BUTTON = false

interface DashboardClientProps {
  golfName: string
  golfId: string | null
}

export function DashboardClient({ golfName, golfId }: DashboardClientProps) {
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? null
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [loading, setLoading] = useState(true)
  const [isNewIncidentModalOpen, setIsNewIncidentModalOpen] = useState(false)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [clubLogoUrl, setClubLogoUrl] = useState<string | null>(null)

  useEffect(() => {
    fetchIncidents()
    fetchCourses()

    const supabase = createClient()
    const config = golfId
      ? { event: "*" as const, schema: "public", table: "incidents", filter: `golf_id=eq.${golfId}` }
      : { event: "*" as const, schema: "public", table: "incidents" }

    const channel = supabase
      .channel("global-incidents-changes")
      .on("postgres_changes", config, () => fetchIncidents())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [golfId])

  useEffect(() => {
    if (!clubId) {
      setClubLogoUrl(null)
      return
    }

    let cancelled = false
    fetch(`/api/clubs?id=${encodeURIComponent(clubId)}`)
      .then((r) => r.json())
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

  const fetchIncidents = async () => {
    try {
      const supabase = createClient()
      let query = supabase
        .from("incidents")
        .select("*")
        .eq("is_active", true)
        .order("created_at", { ascending: false })

      if (golfId) {
        query = query.eq("golf_id", golfId)
      }

      const { data, error } = await query

      if (error) throw error
      setIncidents(data || [])
    } catch (error) {
      clientLogger.error("dashboard fetchIncidents", error)
    } finally {
      setLoading(false)
    }
  }

  const fetchCourses = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("is_active", true)
        .order("name")

      if (error) throw error
      setCourses(data || [])
    } catch (error) {
      clientLogger.error("dashboard fetchCourses", error)
    }
  }

  const poleStats = useMemo((): PoleStats[] => {
    const poles: PoleKey[] = ["SPORTIF", "HOSPITALITY", "TECHNIQUE", "INFRASTRUCTURE"]

    return poles.map((pole) => {
      const poleIncidents = incidents.filter(
        (inc) =>
          inc.pole === pole &&
          !["Resolved", "RESOLVED", "ARCHIVED"].includes(inc.status || "") &&
          inc.is_active !== false
      )

      const totalOpen = poleIncidents.length
      const highPriority = poleIncidents.filter(
        (inc) => inc.priority === "High" || inc.priority === "Critical"
      ).length
      const critical = poleIncidents.filter((inc) => inc.priority === "Critical").length

      let status: "healthy" | "warning" | "critical" = "healthy"
      if (critical > 0 || totalOpen > 10) {
        status = "critical"
      } else if (highPriority > 3 || totalOpen > 5) {
        status = "warning"
      }

      return {
        pole,
        totalOpen,
        highPriority,
        critical,
        status,
      }
    })
  }, [incidents])

  const globalStatus = useMemo(() => {
    const activeOpenIncidents = incidents.filter(
      (inc) =>
        !["Resolved", "RESOLVED", "ARCHIVED"].includes(inc.status || "") &&
        inc.is_active !== false
    )
    const totalOpen = activeOpenIncidents.length
    const critical = activeOpenIncidents.filter((inc) => inc.priority === "Critical").length
    const hasWarningPole = poleStats.some(
      (stat) => stat.status === "warning" || stat.status === "critical"
    )

    if (critical > 0 || hasWarningPole) {
      return {
        label: "Attention requise",
        color: "text-red-700",
        bgColor: "bg-red-500/10",
        borderColor: "ring-red-500/15",
        icon: AlertCircle,
      }
    } else if (totalOpen > 15) {
      return {
        label: "Surveillance",
        color: "text-amber-700",
        bgColor: "bg-amber-500/10",
        borderColor: "ring-amber-500/15",
        icon: TrendingUp,
      }
    } else {
      return {
        label: "Domaine sous contrôle",
        color: "text-emerald-700",
        bgColor: "bg-emerald-500/10",
        borderColor: "ring-emerald-500/15",
        icon: CheckCircle2,
      }
    }
  }, [incidents, poleStats])

  const totalOpenIncidents = incidents.filter(
    (inc) =>
      !["Resolved", "RESOLVED", "ARCHIVED"].includes(inc.status || "") &&
      inc.is_active !== false
  ).length

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="flex h-screen overflow-hidden bg-slate-50 font-sans"
    >
      <PremiumSidebar
        newIncidentsCount={totalOpenIncidents}
        onExportClick={() => setIsExportModalOpen(true)}
        onNewIncidentClick={
          SHOW_NEW_INCIDENT_BUTTON ? () => setIsNewIncidentModalOpen(true) : undefined
        }
      />

      <div className="lg:ml-64 flex flex-1 flex-col overflow-hidden">
        <HeaderWithWeather
          courseName={golfName}
          clubId={clubId || undefined}
          clubLogoUrl={clubLogoUrl}
        />

        <div className="flex-1 overflow-y-auto p-8">
          <motion.div
            initial={{ y: -20, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            transition={{ type: "spring", stiffness: 140, damping: 18 }}
            className={`mb-8 rounded-3xl ${globalStatus.bgColor} p-6 shadow-sm backdrop-blur-md ring-1 ring-white/20 ${globalStatus.borderColor}`}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-4">
                <div className={`p-3 rounded-2xl bg-white/60 shadow-sm backdrop-blur-md ring-1 ring-white/20 ${globalStatus.color}`}>
                  <globalStatus.icon className="h-6 w-6" />
                </div>
                <div>
                  <h2 className="text-sm font-medium text-slate-600 mb-1">Statut global</h2>
                  <p className={`text-2xl font-extrabold tracking-tight ${globalStatus.color}`}>
                    {globalStatus.label}
                  </p>
                </div>
              </div>
              <div className="text-right">
                <p className="text-sm text-slate-600">Incidents ouverts</p>
                <p className="text-3xl font-extrabold tracking-tight text-slate-900">{totalOpenIncidents}</p>
              </div>
            </div>
          </motion.div>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {loading ? (
              Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-48 rounded-3xl" />
              ))
            ) : (
              poleStats.map((stat, index) => {
                const config = POLE_CONFIG[stat.pole]
                const Icon = config.icon

                const statusColors = {
                  healthy: {
                    text: "text-emerald-700",
                    bg: "bg-emerald-500/10",
                    ring: "ring-emerald-500/15",
                    badge: "bg-emerald-500/10 text-emerald-800 ring-1 ring-emerald-500/15",
                  },
                  warning: {
                    text: "text-amber-700",
                    bg: "bg-amber-500/10",
                    ring: "ring-amber-500/15",
                    badge: "bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/15",
                  },
                  critical: {
                    text: "text-red-700",
                    bg: "bg-red-500/10",
                    ring: "ring-red-500/15",
                    badge: "bg-red-500/10 text-red-800 ring-1 ring-red-500/15",
                  },
                }

                const colors = statusColors[stat.status]

                return (
                  <motion.div
                    key={stat.pole}
                    initial={{ y: 20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    transition={{ type: "spring", stiffness: 140, damping: 18, delay: index * 0.06 }}
                    className={`rounded-3xl ${colors.bg} p-6 shadow-sm backdrop-blur-md ring-1 ring-white/20 ${colors.ring} transition-all duration-300 hover:shadow-xl hover:scale-[1.02]`}
                  >
                    <div className="flex items-start justify-between mb-4">
                      <div className={`p-3 rounded-2xl bg-white/60 shadow-sm backdrop-blur-md ring-1 ring-white/20 ${config.color}`}>
                        <Icon className="h-6 w-6" />
                      </div>
                      <span
                        className={`px-2.5 py-1 rounded-full text-xs font-semibold tracking-tight shadow-sm ${colors.badge}`}
                      >
                        {stat.status === "healthy" && "✓"}
                        {stat.status === "warning" && "⚠"}
                        {stat.status === "critical" && "!"}
                      </span>
                    </div>

                    <h3 className="text-lg font-extrabold tracking-tight text-slate-900 mb-1">
                      {config.label}
                    </h3>

                    <div className="mt-4 space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-sm text-slate-600">Ouverts</span>
                        <span className={`text-xl font-bold ${colors.text}`}>
                          {stat.totalOpen}
                        </span>
                      </div>
                      {stat.highPriority > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-slate-600">Prioritaires</span>
                          <span className="text-sm font-semibold text-amber-600">
                            {stat.highPriority}
                          </span>
                        </div>
                      )}
                      {stat.critical > 0 && (
                        <div className="flex items-center justify-between">
                          <span className="text-sm text-slate-600">Critiques</span>
                          <span className="text-sm font-semibold text-red-600">
                            {stat.critical}
                          </span>
                        </div>
                      )}
                    </div>
                  </motion.div>
                )
              })
            )}
          </div>
        </div>
      </div>

      <NewIncidentModal
        open={isNewIncidentModalOpen}
        onOpenChange={setIsNewIncidentModalOpen}
        onSuccess={() => {
          fetchIncidents()
        }}
      />

      <ExportModal
        open={isExportModalOpen}
        onOpenChange={setIsExportModalOpen}
        courses={courses}
        clubName={golfName}
        clubId={clubId}
        displayName={userContext?.displayName}
      />
    </motion.div>
  )
}
