"use client"

import { useEffect, useMemo, useState } from "react"
import { motion, AnimatePresence } from "framer-motion"
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
} from "recharts"
import {
  Activity,
  AlertTriangle,
  BarChart2,
  Clock3,
  Flame,
  Loader2,
  Plus,
  X,
} from "lucide-react"

import { PremiumSidebar } from "@/components/dashboard/premium-sidebar"
import { HeaderWithWeather } from "@/components/dashboard/header-with-weather"
import { IncidentFlowCardWide } from "@/components/dashboard/incident-flow-card-wide"
import { IncidentDrawer } from "@/components/dashboard/incident-drawer"
import { NewIncidentModalDynamic } from "@/components/dashboard/new-incident-modal-dynamic"
import { Skeleton } from "@/components/ui/skeleton"
import { Button } from "@/components/ui/button"
import { Toaster } from "@/components/ui/toaster"
import { useToast } from "@/components/ui/use-toast"
import { Incident, Club, Course } from "@/lib/types"
import { ExportModal } from "@/components/dashboard/export-modal"
import { createClient } from "@/lib/supabase/client"
import { ActivityFeed } from "@/components/dashboard/activity-feed"
import { clientLogger } from "@/lib/logger-client"
import { cn } from "@/lib/utils"
import { useUserContext } from "@/lib/user-context"
import { AppContextGuard } from "@/components/app-context-guard"

const SHOW_NEW_INCIDENT_BUTTON = false

type TrendPoint = {
  label: string
  created: number
  resolved: number
}

type PriorityPoint = {
  name: string
  value: number
  color: string
}

const normalizeStatus = (status?: string | null) =>
  (status || "").toString().toUpperCase()

const normalizePriority = (priority?: string | null) =>
  (priority || "").toString().toUpperCase()

export default function DashboardPage() {
  const userContext = useUserContext()
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [club, setClub] = useState<Club | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isNewIncidentModalOpen, setIsNewIncidentModalOpen] = useState(false)
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [showLiveView, setShowLiveView] = useState(false)
  const [drawerOpenedFromLiveView, setDrawerOpenedFromLiveView] = useState(false)
  const [isExportModalOpen, setIsExportModalOpen] = useState(false)
  const [courses, setCourses] = useState<Course[]>([])
  const { toast } = useToast()

  const fetchCourses = async () => {
    const clubId = userContext?.defaultClubId
    if (!clubId) return
    try {
      const res = await fetch(`/api/courses?club_id=${clubId}&active_only=false`)
      if (res.ok) {
        const data = await res.json()
        setCourses(data || [])
      }
    } catch {
      // silent
    }
  }

  useEffect(() => {
    if (!userContext) return

    fetchIncidents()
    fetchClubBrand(userContext.defaultClubId)
    fetchCourses()

    const supabase = createClient()
    const realtimeFilter = userContext.defaultGolfId
      ? { event: "*" as const, schema: "public", table: "incidents", filter: `golf_id=eq.${userContext.defaultGolfId}` }
      : { event: "*" as const, schema: "public", table: "incidents" }

    const channel = supabase
      .channel("incidents-dashboard")
      .on("postgres_changes", realtimeFilter, () => fetchIncidents())
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [userContext])

  const applyBrandColor = (hex?: string | null) => {
    const safe = hex || "#064e3b"
    const sanitized = safe.startsWith("#") ? safe : `#${safe}`
    document.documentElement.style.setProperty("--brand-color", sanitized)
  }

  const fetchClubBrand = async (clubId?: string | null) => {
    try {
      const params = new URLSearchParams()
      if (clubId) params.set("id", clubId)
      const url = params.toString() ? `/api/clubs?${params}` : "/api/clubs"
      const response = await fetch(url)
      if (!response.ok) return
      const data = await response.json()
      setClub(data)
      applyBrandColor(data.primary_color)
    } catch {
      // silent
    }
  }

  const fetchIncidents = async () => {
    try {
      setError(null)
      setLoading(true)
      const params = new URLSearchParams()
      if (userContext?.defaultClubId) params.set("club_id", userContext.defaultClubId)
      if (userContext?.defaultGolfId) params.set("golf_id", userContext.defaultGolfId)
      const url = params.toString() ? `/api/incidents?${params}` : "/api/incidents"
      const response = await fetch(url)
      if (!response.ok) throw new Error("Impossible de charger les incidents")
      const data = await response.json()
      setIncidents(data || [])
    } catch (err) {
      setError("Erreur de connexion à la base de données")
      toast({
        title: "Erreur",
        description: "Impossible de charger les incidents. Vérifiez votre connexion.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const normalizedIncidents = useMemo(
    () =>
      incidents.map((inc) => ({
        ...inc,
        statusNormalized: normalizeStatus(inc.status),
        priorityNormalized: normalizePriority(inc.priority),
      })),
    [incidents]
  )

  const openIncidents = normalizedIncidents.filter(
    (inc) => !["RESOLVED", "ARCHIVED"].includes(inc.statusNormalized)
  )
  const urgentIncidents = openIncidents.filter((inc) =>
    ["HIGH", "CRITICAL"].includes(inc.priorityNormalized)
  )

  const averageResolution = useMemo(() => {
    const resolved = normalizedIncidents.filter(
      (inc) => inc.resolved_at && inc.statusNormalized === "RESOLVED"
    )
    if (!resolved.length) return "—"

    const totalMinutes = resolved.reduce((acc, inc) => {
      if (!inc.resolved_at) return acc
      const diff =
        (new Date(inc.resolved_at).getTime() -
          new Date(inc.created_at).getTime()) /
        (1000 * 60)
      return acc + diff
    }, 0)
    const minutes = totalMinutes / resolved.length
    const hours = Math.floor(minutes / 60)
    const rest = Math.round(minutes % 60)
    return `${hours}h${rest.toString().padStart(2, "0")}`
  }, [normalizedIncidents])

  const trendData: TrendPoint[] = useMemo(() => {
    const today = new Date()
    return Array.from({ length: 10 }).map((_, idx) => {
      const day = new Date(today)
      day.setDate(today.getDate() - (9 - idx))
      const label = day.toLocaleDateString("fr-FR", {
        day: "2-digit",
        month: "2-digit",
      })
      const created = normalizedIncidents.filter(
        (inc) => new Date(inc.created_at).toDateString() === day.toDateString()
      ).length
      const resolved = normalizedIncidents.filter(
        (inc) =>
          inc.resolved_at &&
          new Date(inc.resolved_at).toDateString() === day.toDateString()
      ).length

      return { label, created, resolved }
    })
  }, [normalizedIncidents])

  const priorityData: PriorityPoint[] = useMemo(() => {
    const getCount = (priority: string) =>
      openIncidents.filter(
        (inc) => normalizePriority(inc.priority) === priority
      ).length

    return [
      { name: "Critiques", value: getCount("CRITICAL"), color: "#ef4444" },
      { name: "Hautes", value: getCount("HIGH"), color: "#f97316" },
      { name: "Moyennes", value: getCount("MEDIUM"), color: "#0ea5e9" },
      { name: "Basses", value: getCount("LOW"), color: "#10b981" },
    ]
  }, [openIncidents])

  const handleOpenIncident = (incident: Incident) => {
    setSelectedIncident(incident)
    setIsDrawerOpen(true)
  }

  const handleOpenIncidentFromLiveView = (incident: Incident) => {
    setDrawerOpenedFromLiveView(true) // Marquer qu'on vient du flux en direct
    setSelectedIncident(incident)
    setIsDrawerOpen(true)
    // NE PAS fermer showLiveView - on le garde en arrière-plan
  }

  const handleCloseDrawer = () => {
    setIsDrawerOpen(false)
    // Si on venait du flux en direct, garder le flux ouvert (il reste visible en arrière-plan)
    // Réinitialiser le flag après un court délai pour permettre l'animation
    setTimeout(() => {
      setDrawerOpenedFromLiveView(false)
    }, 300)
  }

  const handleTreatIncident = async (incidentId: string) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("incidents")
        .update({ status: "RESOLVED", resolved_at: new Date().toISOString() })
        .eq("id", incidentId)
      if (error) throw error
      fetchIncidents()
    } catch (error) {
      clientLogger.error("handleTreatIncident", error)
    }
  }

  const handleArchiveIncident = async (incidentId: string) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("incidents")
        .update({ status: "ARCHIVED" })
        .eq("id", incidentId)
      if (error) throw error
      fetchIncidents()
    } catch (error) {
      clientLogger.error("handleArchiveIncident", error)
    }
  }

  const handleUrgentIncident = async (incidentId: string) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("incidents")
        .update({ priority: "Critical" })
        .eq("id", incidentId)
      if (error) throw error
      fetchIncidents()
    } catch (error) {
      clientLogger.error("handleUrgentIncident", error)
    }
  }

  const allIncidentsSorted = useMemo(
    () =>
      [...incidents].sort(
        (a, b) =>
          new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
      ),
    [incidents]
  )

  return (
    <AppContextGuard>
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="flex h-screen overflow-hidden bg-slate-50 font-sans"
    >
      <PremiumSidebar
        onExportClick={() => setIsExportModalOpen(true)}
        onNewIncidentClick={SHOW_NEW_INCIDENT_BUTTON ? () => setIsNewIncidentModalOpen(true) : undefined}
      />

      <div className="lg:ml-64 flex flex-1 flex-col overflow-hidden">
        <HeaderWithWeather
          courseName="Tableau de bord"
          golfName={userContext?.golfName ?? club?.nom}
          clubId={userContext?.defaultClubId ?? undefined}
        />

        <main className="flex-1 overflow-y-auto">
          <div className="w-full px-6 py-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-sm font-semibold text-emerald-700">
                  {club?.nom || "GreenLog"} · Supervision
                </p>
                <h1 className="text-2xl font-bold text-slate-900">Pilotage temps réel</h1>
                <p className="text-sm text-slate-500">
                  Incidents ouverts, urgences, et performances de résolution
                </p>
              </div>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="border-slate-200"
                  onClick={fetchIncidents}
                  disabled={loading}
                >
                  {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Actualiser"}
                </Button>
                {SHOW_NEW_INCIDENT_BUTTON && (
                  <Button
                    className="bg-[var(--brand-color)] text-white hover:opacity-90"
                    onClick={() => setIsNewIncidentModalOpen(true)}
                  >
                    <Plus className="h-4 w-4 mr-2" />
                    Nouveau signalement
                  </Button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <KpiCard
                icon={<Activity className="h-5 w-5 text-emerald-700" />}
                title="Incidents ouverts"
                value={loading ? "-" : openIncidents.length}
                badge="Temps réel"
                accent="emerald"
                loading={loading}
              />
              <KpiCard
                icon={<Flame className="h-5 w-5 text-amber-700" />}
                title="Urgences"
                value={loading ? "-" : urgentIncidents.length}
                badge="High + Critical"
                accent="amber"
                loading={loading}
              />
              <KpiCard
                icon={<Clock3 className="h-5 w-5 text-indigo-700" />}
                title="Temps moyen de résolution"
                value={loading ? "-" : averageResolution}
                badge="Incidents clos"
                accent="indigo"
                loading={loading}
              />
              <KpiCard
                icon={<AlertTriangle className="h-5 w-5 text-rose-700" />}
                title="Alertes système"
                value={error ? "1" : "0"}
                badge={error ? "Vérifiez la connexion" : "OK"}
                accent={error ? "rose" : "emerald"}
                loading={false}
              />
            </div>

            <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">
              <div className="xl:col-span-2 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700">
                      Activité des 10 derniers jours
                    </p>
                    <h3 className="text-lg font-semibold text-slate-900">
                      Créations & résolutions
                    </h3>
                  </div>
                  <BarChart2 className="h-5 w-5 text-slate-400" />
                </div>
                {loading ? (
                  <Skeleton className="h-64 w-full" />
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={trendData}>
                        <defs>
                          <linearGradient id="colorCreated" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#22c55e" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#22c55e" stopOpacity={0} />
                          </linearGradient>
                          <linearGradient id="colorResolved" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.35} />
                            <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="label" tickLine={false} axisLine={false} />
                        <Tooltip
                          contentStyle={{
                            borderRadius: 12,
                            borderColor: "#e2e8f0",
                            boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
                          }}
                          formatter={(value: any, name: any) => {
                            const label =
                              name === "created"
                                ? "Créés"
                                : name === "resolved"
                                  ? "Résolus"
                                  : String(name)
                            return [value, label]
                          }}
                        />
                        <Area
                          type="monotone"
                          dataKey="created"
                          name="Créés"
                          stroke="#22c55e"
                          fill="url(#colorCreated)"
                          strokeWidth={2}
                        />
                        <Area
                          type="monotone"
                          dataKey="resolved"
                          name="Résolus"
                          stroke="#3b82f6"
                          fill="url(#colorResolved)"
                          strokeWidth={2}
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex items-center justify-between mb-4">
                  <div>
                    <p className="text-xs font-semibold text-emerald-700">
                      État des priorités
                    </p>
                    <h3 className="text-lg font-semibold text-slate-900">
                      Urgences et sévérités
                    </h3>
                  </div>
                  <AlertTriangle className="h-5 w-5 text-amber-500" />
                </div>
                {loading ? (
                  <Skeleton className="h-64 w-full" />
                ) : (
                  <div className="h-64">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={priorityData} barSize={24}>
                        <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                        <XAxis dataKey="name" tickLine={false} axisLine={false} />
                        <Tooltip
                          cursor={{ fill: "#f8fafc" }}
                          contentStyle={{
                            borderRadius: 12,
                            borderColor: "#e2e8f0",
                            boxShadow: "0 10px 30px rgba(15,23,42,0.08)",
                          }}
                        />
                        <Bar dataKey="value" radius={[6, 6, 0, 0]}>
                          {priorityData.map((entry, index) => (
                            <Cell key={`cell-${index}`} fill={entry.color} />
                          ))}
                        </Bar>
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">
                    Derniers signalements
                  </p>
                  <h3 className="text-lg font-semibold text-slate-900">
                    Flux terrain (6 derniers)
                  </h3>
                </div>
                <Button
                  variant="outline"
                  size="sm"
                  className="border-slate-200"
                  onClick={() => setShowLiveView(true)}
                >
                  Flux en direct
                </Button>
              </div>
              {loading ? (
                <div className="space-y-3">
                  {Array.from({ length: 4 }).map((_, idx) => (
                    <Skeleton key={idx} className="h-24 w-full" />
                  ))}
                </div>
              ) : openIncidents.length === 0 ? (
                <div className="rounded-xl border border-dashed border-slate-200 bg-slate-50 p-10 text-center">
                  <p className="text-sm text-slate-500 mb-4">
                    Aucun incident en cours. Tout est sous contrôle.
                  </p>
                  <p className="text-xs text-slate-400">
                    Première configuration ? Allez dans <a href="/admin/configuration" className="text-emerald-600 hover:underline font-medium">Configuration</a> pour définir vos pôles, catégories et équipe.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  {openIncidents.slice(0, 6).map((incident) => (
                    <IncidentFlowCardWide
                      key={incident.id}
                      incident={incident}
                      onClick={() => handleOpenIncident(incident)}
                      onTreat={() => handleTreatIncident(incident.id)}
                      onArchive={() => handleArchiveIncident(incident.id)}
                      onUrgent={() => handleUrgentIncident(incident.id)}
                    />
                  ))}
                </div>
              )}
            </div>
          </div>
        </main>
      </div>

      <IncidentDrawer
        incident={selectedIncident}
        isOpen={isDrawerOpen}
        onClose={handleCloseDrawer}
        onSaveNote={fetchIncidents}
        onPhotoUploaded={fetchIncidents}
        onStatusChange={fetchIncidents}
      />

      <ExportModal
        open={isExportModalOpen}
        onOpenChange={setIsExportModalOpen}
        courses={courses}
        clubName={club?.nom || userContext?.golfName || "GreenLog"}
        clubId={userContext?.defaultClubId ?? undefined}
        displayName={userContext?.displayName}
      />

      <NewIncidentModalDynamic
        open={isNewIncidentModalOpen}
        onOpenChange={setIsNewIncidentModalOpen}
        onSuccess={(incident) => {
          if (incident) {
            setIncidents((prev) => [incident, ...prev])
          } else {
            fetchIncidents()
          }
        }}
      />

      <AnimatePresence>
        {showLiveView && (
          <>
            {/* Backdrop - Ajuster l'opacité si drawer ouvert */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: isDrawerOpen ? 0.4 : 0.2 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              onClick={() => {
                // Ne fermer que si drawer n'est pas ouvert
                if (!isDrawerOpen) {
                  setShowLiveView(false)
                }
              }}
              className={cn(
                "fixed inset-0 bg-black/20 backdrop-blur-md",
                isDrawerOpen ? "z-[45] backdrop-blur-lg" : "z-50"
              )}
            />
            
            {/* Slide-over depuis la droite - Réduire visuellement quand drawer ouvert */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ 
                x: 0,
                scale: isDrawerOpen ? 0.96 : 1,
              }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", stiffness: 450, damping: 35 }}
              className={cn(
                "fixed right-0 top-0 h-full w-full max-w-4xl bg-white shadow-2xl border-l border-slate-200 flex flex-col",
                isDrawerOpen ? "z-[45] opacity-70" : "z-50 opacity-100"
              )}
              onClick={(e) => {
                // Empêcher la fermeture si drawer ouvert
                if (isDrawerOpen) e.stopPropagation()
              }}
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <div>
                  <p className="text-xs font-semibold text-emerald-700">Flux en direct</p>
                  <h3 className="text-lg font-semibold text-slate-900">Activité temps réel</h3>
                </div>
                <Button variant="ghost" size="icon" onClick={() => setShowLiveView(false)}>
                  <X className="h-4 w-4" />
                </Button>
              </div>
              <div className="flex-1 overflow-y-auto p-6 bg-slate-50/60">
                {loading ? (
                  <div className="space-y-2">
                    {Array.from({ length: 10 }).map((_, i) => (
                      <div key={i} className="h-14 bg-white border border-slate-200 rounded-lg animate-pulse" />
                    ))}
                  </div>
                ) : (
                  <ActivityFeed 
                    incidents={allIncidentsSorted}
                    onIncidentClick={(incident) => {
                      handleOpenIncidentFromLiveView(incident)
                    }}
                  />
                )}
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
      <Toaster />
    </motion.div>
    </AppContextGuard>
  )
}

type KpiCardProps = {
  title: string
  value: string | number
  badge: string
  icon: React.ReactNode
  accent: "emerald" | "amber" | "indigo" | "rose"
  loading?: boolean
}

const accentClasses: Record<KpiCardProps["accent"], string> = {
  emerald: "bg-emerald-50 text-emerald-700",
  amber: "bg-amber-50 text-amber-700",
  indigo: "bg-indigo-50 text-indigo-700",
  rose: "bg-rose-50 text-rose-700",
}

function KpiCard({ title, value, badge, icon, accent, loading }: KpiCardProps) {
  return (
    <div className="rounded-3xl border border-slate-100 bg-white p-6 shadow-sm transition-all hover:shadow-xl">
      <div className="flex items-center justify-between mb-4">
        <div className={`flex h-12 w-12 items-center justify-center rounded-full ${accentClasses[accent]}`}>
          {icon}
        </div>
        <span className="text-sm text-slate-500">{badge}</span>
      </div>
      <p className="text-base text-slate-500">{title}</p>
      {loading ? (
        <Skeleton className="mt-2 h-10 w-32" />
      ) : (
        <p className="text-3xl font-bold text-slate-900 mt-2">{value}</p>
      )}
    </div>
  )
}
