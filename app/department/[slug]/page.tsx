"use client"

import { useEffect, useState } from "react"
import { useParams } from "next/navigation"
import { motion } from "framer-motion"
import { PremiumSidebar } from "@/components/dashboard/premium-sidebar"
import { useUserContext } from "@/lib/user-context"
import { HeaderWithWeather } from "@/components/dashboard/header-with-weather"
import { IncidentTableDense } from "@/components/dashboard/incident-table-dense"
import { Button } from "@/components/ui/button"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Plus, Filter, Flag } from "lucide-react"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Incident, Priority, Pole } from "@/lib/types"
import { NewIncidentModalDynamic } from "@/components/dashboard/new-incident-modal-dynamic"
import { IncidentDrawer } from "@/components/dashboard/incident-drawer"
import { Toaster } from "@/components/ui/toaster"
import { LoadingScreen } from "@/components/loading-screen"
import { useToast } from "@/components/ui/use-toast"
import { SegmentControl } from "@/components/ui/segment-control"
import * as LucideIcons from "lucide-react"

const SHOW_NEW_INCIDENT_BUTTON = false

// Mapping des icônes disponibles (fallback)
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Flag,
}

function getIconByName(iconName: string | null): React.ComponentType<{ className?: string }> {
  if (!iconName) return Flag
  const IconComponent = (LucideIcons as any)[iconName] || ICON_MAP[iconName]
  return IconComponent || Flag
}

export default function DepartmentPage() {
  const params = useParams()
  const slug = params.slug as string
  const [pole, setPole] = useState<Pole | null>(null)
  const [loadingPole, setLoadingPole] = useState(true)
  
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [filteredIncidents, setFilteredIncidents] = useState<Incident[]>([])
  const [selectedPriority, setSelectedPriority] = useState<Priority | "all">("all")
  // Vue ultra simple: par défaut on masque les terminés/archivés
  const [statusView, setStatusView] = useState<"active" | "resolved" | "archived">("active")
  const [selectedIncident, setSelectedIncident] = useState<Incident | null>(null)
  const [isDrawerOpen, setIsDrawerOpen] = useState(false)
  const [isNewIncidentModalOpen, setIsNewIncidentModalOpen] = useState(false)
  const [loading, setLoading] = useState(true)
  const { toast } = useToast()
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? ""

  // Charger le pôle depuis la base de données en utilisant le slug
  useEffect(() => {
    if (!slug || !clubId) {
      if (!clubId) setLoadingPole(true)
      return
    }

    const loadPole = async () => {
      try {
        setLoadingPole(true)
        const supabase = createClient()

        const decodedSlug = decodeURIComponent(slug || "").toLowerCase().trim()

        const toSlugKey = (s: string) =>
          s
            .toLowerCase()
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .replace(/[\s_]+/g, "-")
            .replace(/-+/g, "-")
            .replace(/^-|-$/g, "")

        const slugKey = toSlugKey(decodedSlug)

        const { data: polesData, error } = await supabase
          .from("poles")
          .select("*")
          .eq("club_id", clubId)
          .eq("is_active", true)

        if (error) throw error

        const foundPole = polesData?.find(
          p =>
            toSlugKey(p.name || "") === slugKey || toSlugKey(p.label || "") === slugKey
        )

        if (!foundPole) {
          setPole(null)
          return
        }

        setPole(foundPole)
      } catch (error) {
        clientLogger.error("department loadPole", error)
        setPole(null)
      } finally {
        setLoadingPole(false)
      }
    }

    loadPole()
  }, [slug, clubId])

  useEffect(() => {
    if (pole) {
      fetchIncidents()
      
      const supabase = createClient()
      const channel = supabase
        .channel(`department-${slug}-changes`)
        .on(
          "postgres_changes",
          {
            event: "*",
            schema: "public",
            table: "incidents",
            filter: `club_id=eq.${clubId}`,
          },
          () => {
            fetchIncidents()
          }
        )
        .subscribe()

      return () => {
        supabase.removeChannel(channel)
      }
    }
  }, [pole, clubId])

  useEffect(() => {
    let filtered = incidents

    if (selectedPriority !== "all") {
      filtered = filtered.filter(inc => inc.priority === selectedPriority)
    }

    const normalized = (s?: string | null) => (s || "").toString().toUpperCase()
    filtered = filtered.filter((inc) => {
      const s = normalized(inc.status)
      if (statusView === "active") return !["RESOLVED", "ARCHIVED"].includes(s)
      if (statusView === "resolved") return s === "RESOLVED"
      if (statusView === "archived") return s === "ARCHIVED"
      return true
    })

    setFilteredIncidents(filtered)
  }, [incidents, selectedPriority, statusView])

  const fetchIncidents = async () => {
    if (!pole) return
    
    try {
      setLoading(true)
      const supabase = createClient()
      
      // Récupérer les catégories et sous-catégories du pôle pour enrichir l'affichage
      const { data: categories } = await supabase
        .from("categories")
        .select("id, name")
        .eq("club_id", clubId)
        .eq("pole_id", pole.id)
        .eq("is_active", true)

      const categoryIds = categories?.map((c) => c.id) || []

      let subcategories: { id: string; name: string; category_id: string }[] = []
      if (categoryIds.length > 0) {
        const { data: subcategoriesData } = await supabase
          .from("subcategories")
          .select("id, name, category_id")
          .eq("club_id", clubId)
          .in("category_id", categoryIds)
          .eq("is_active", true)

        subcategories = subcategoriesData || []
      }

      // Récupérer les incidents pertinents via l'API (pagination côté serveur, évite la limite implicite)
      const params = new URLSearchParams()
      params.set("club_id", clubId)
      params.set("limit", "5000")
      params.set("pole_id", pole.id)
      params.set("pole", pole.name)
      if (categoryIds.length > 0) params.set("category_ids", categoryIds.join(","))

      const res = await fetch(`/api/incidents?${params.toString()}`)
      if (!res.ok) throw new Error("Erreur de chargement")
      const data: Incident[] = await res.json()

      const categoryNameById = (categories || []).reduce<Record<string, string>>((acc, cat) => {
        acc[cat.id] = cat.name
        return acc
      }, {})

      const subcategoryNameById = subcategories.reduce<Record<string, string>>((acc, sub) => {
        acc[sub.id] = sub.name
        return acc
      }, {})

      const enrichedIncidents = (data || []).map((inc) => {
        const subLabel = inc.subcategory_id ? subcategoryNameById[inc.subcategory_id] : undefined
        const catLabel = inc.category_id ? categoryNameById[inc.category_id] : undefined
        const label = subLabel || catLabel || inc.description || inc.category || "Incident"
        return { ...inc, category: label }
      })

      setIncidents(enrichedIncidents)
    } catch (error) {
      clientLogger.error("department fetchIncidents", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les incidents",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSaveNote = async (incidentId: string, note: string) => {
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("incidents")
        .update({ internal_note: note })
        .eq("id", incidentId)

      if (error) throw error
      
      toast({
        title: "Note sauvegardée",
        description: "La note a été enregistrée avec succès",
      })

      fetchIncidents()
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder la note",
        variant: "destructive",
      })
    }
  }

  if (loadingPole || !clubId) {
    return <LoadingScreen message="Chargement du pôle..." />
  }

  if (!pole) {
    return (
      <div className="flex h-screen items-center justify-center bg-[#F8FAFC]">
        <div className="text-center">
          <p className="text-lg font-semibold text-slate-900 mb-2">Pôle non trouvé</p>
          <p className="text-sm text-slate-600">
            Le pôle &quot;{decodeURIComponent(slug || "")}&quot; n&apos;existe pas dans la base de données.
          </p>
        </div>
      </div>
    )
  }

  const IconComponent = getIconByName(pole.icon)

  const openCount = incidents.filter(inc => !["RESOLVED", "ARCHIVED"].includes((inc.status || "").toString().toUpperCase())).length
  const criticalCount = incidents.filter(
    inc => (inc.priority === "Critical" || inc.priority === "High") && !["RESOLVED", "ARCHIVED"].includes((inc.status || "").toString().toUpperCase())
  ).length
  const resolvedCount = incidents.filter(inc => (inc.status || "").toString().toUpperCase() === "RESOLVED").length
  const archivedCount = incidents.filter(inc => (inc.status || "").toString().toUpperCase() === "ARCHIVED").length

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="flex h-screen overflow-hidden bg-[#F8FAFC] font-sans"
    >
      <PremiumSidebar 
        onNewIncidentClick={SHOW_NEW_INCIDENT_BUTTON ? () => setIsNewIncidentModalOpen(true) : undefined}
      />
      
      <div className="lg:ml-64 flex flex-1 flex-col overflow-hidden">
        <HeaderWithWeather courseName={pole.label} clubId={clubId || undefined} />
        
        <div className="flex-1 overflow-y-auto bg-[#F8FAFC]">
          <div className="w-full px-6 py-6">
            {/* Header */}
            <div className="flex items-center justify-between mb-6">
              <div className="flex items-center gap-3">
                <div className="p-2 rounded-md bg-white shadow-sm">
                  <IconComponent className="h-5 w-5 text-[#111827]" />
                </div>
                <div>
                  <h1 className="text-xl font-semibold text-[#111827]">
                    {pole.label}
                  </h1>
                  <div className="flex items-center gap-4 text-sm text-slate-600 mt-0.5">
                      <span>{openCount} actifs</span>
                      <span>{resolvedCount} résolus</span>
                      <span>{archivedCount} archivés</span>
                    {criticalCount > 0 && (
                      <span className="text-red-600 font-medium">{criticalCount} urgences</span>
                    )}
                  </div>
                </div>
              </div>
              {SHOW_NEW_INCIDENT_BUTTON && (
                <Button
                  className="bg-slate-800 hover:bg-slate-900 text-white shadow-sm"
                  onClick={() => setIsNewIncidentModalOpen(true)}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Nouveau Signalement
                </Button>
              )}
            </div>

            {/* Filtres */}
            <div className="flex flex-wrap items-center gap-3 mb-4 bg-white px-4 py-3 rounded-lg border border-[#E5E7EB] shadow-sm">
              <Filter className="h-4 w-4 text-slate-400" />
              <SegmentControl
                value={statusView}
                onValueChange={(v) => setStatusView(v as typeof statusView)}
                options={[
                  { value: "active", label: "Actifs" },
                  { value: "resolved", label: "Résolus" },
                  { value: "archived", label: "Archivés" },
                ]}
              />
              <Select value={selectedPriority} onValueChange={(value) => setSelectedPriority(value as Priority | "all")}>
                <SelectTrigger className="w-[180px]">
                  <SelectValue placeholder="Toutes les priorités" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">Toutes les priorités</SelectItem>
                  <SelectItem value="Critical">Critique</SelectItem>
                  <SelectItem value="High">Haute</SelectItem>
                  <SelectItem value="Medium">Moyenne</SelectItem>
                  <SelectItem value="Low">Basse</SelectItem>
                </SelectContent>
              </Select>
            </div>

            {/* Tableau */}
            <div className="bg-white rounded-lg border border-[#E5E7EB] shadow-sm overflow-hidden">
              {loading ? (
                <div className="p-12 text-center text-slate-500">Chargement...</div>
              ) : (
                <IncidentTableDense
                  incidents={filteredIncidents}
                  onIncidentClick={(incident) => {
                    setSelectedIncident(incident)
                    setIsDrawerOpen(true)
                  }}
                  onAssignmentChange={() => {
                    fetchIncidents()
                  }}
                />
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Modals */}
      <NewIncidentModalDynamic
        open={isNewIncidentModalOpen}
        onOpenChange={setIsNewIncidentModalOpen}
        onSuccess={(incident) => {
          if (incident) {
            setIncidents((prev) => [incident, ...prev])
          }
        }}
      />

      <IncidentDrawer
        incident={selectedIncident}
        isOpen={isDrawerOpen}
        onClose={() => setIsDrawerOpen(false)}
        onSaveNote={handleSaveNote}
        onPhotoUploaded={() => {
          fetchIncidents()
        }}
        onStatusChange={fetchIncidents}
      />

      <Toaster />
    </motion.div>
  )
}
