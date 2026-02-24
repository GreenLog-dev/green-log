"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { BadgeInfo, CheckCircle2, Flame, Loader2, MapPin, Sparkles } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import { Toaster } from "@/components/ui/toaster"
import { Incident, Staff } from "@/lib/types"

type StatusKey = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ARCHIVED"
type PriorityKey = "Low" | "Medium" | "High" | "Critical"

const statusGlow: Record<StatusKey, string> = {
  OPEN: "text-slate-700 bg-slate-100 ring-1 ring-slate-200 shadow-[0_0_12px_rgba(100,116,139,0.12)]",
  IN_PROGRESS: "text-amber-800 bg-amber-50 ring-1 ring-amber-200 shadow-[0_0_14px_rgba(251,191,36,0.35)]",
  RESOLVED: "text-emerald-800 bg-emerald-50 ring-1 ring-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.35)]",
  ARCHIVED: "text-slate-500 bg-slate-100 ring-1 ring-slate-200 shadow-[0_0_12px_rgba(100,116,139,0.10)]",
}

const priorityBadge: Record<PriorityKey, string> = {
  Low: "bg-slate-100 text-slate-700 border border-slate-200",
  Medium: "bg-sky-50 text-sky-700 border border-sky-200",
  High: "bg-amber-50 text-amber-700 border border-amber-200",
  Critical: "bg-rose-50 text-rose-700 border border-rose-200",
}

export default function StaffMobilePage() {
  const params = useParams<{ id: string }>()
  const staffId = params?.id
  const [staff, setStaff] = useState<Staff | null>(null)
  const [incidents, setIncidents] = useState<Incident[]>([])
  const [loading, setLoading] = useState(true)
  const [badgeAlert, setBadgeAlert] = useState(false)
  const [newTaskIds, setNewTaskIds] = useState<Set<string>>(new Set())
  const { toast } = useToast()

  useEffect(() => {
    if (!staffId) return
    fetchAll()
    const supabase = createClient()
    
    // Canal 1: Écouter les changements dans incident_assignees (assignation multi-personnes)
    const channelAssignees = supabase
      .channel(`incident-assignees-staff-${staffId}`)
      .on(
        "postgres_changes",
        { 
          event: "*", 
          schema: "public", 
          table: "incident_assignees",
          filter: `staff_id=eq.${staffId}` // Filtrer les assignations à cet employé
        },
        async (payload) => {
          if (payload.eventType === "INSERT") {
            // Nouvelle assignation - récupérer l'incident
            const incidentId = (payload.new as any).incident_id
            const { data: incidentData } = await supabase
              .from("incidents")
              .select("*")
              .eq("id", incidentId)
              .maybeSingle()
            
            if (incidentData && incidentData.is_active && 
                (incidentData.status === "OPEN" || incidentData.status === "IN_PROGRESS")) {
              setBadgeAlert(true)
              setNewTaskIds((prev) => new Set(prev).add(incidentId))
              
              // Vibrer si l'API de vibration est disponible
              if (navigator.vibrate) {
                navigator.vibrate([100, 50, 100])
              }
              
              // Notification visuelle
              toast({
                title: "Nouvelle tâche assignée",
                description: `Tâche: ${incidentData.description || "Nouveau signalement"}`,
              })
              
              // Rafraîchir les incidents
              fetchIncidents()
            }
          } else if (payload.eventType === "DELETE" || payload.eventType === "UPDATE") {
            // Désassignation ou modification - recharger
            fetchIncidents()
          }
        }
      )
      .subscribe()

    // Canal 2: Écouter les changements dans incidents (pour assigned_to legacy et statuts)
    const channelIncidents = supabase
      .channel(`staff-mobile-${staffId}`)
      .on(
        "postgres_changes",
        { 
          event: "*", 
          schema: "public", 
          table: "incidents",
          filter: `assigned_to=eq.${staffId}` // Filtrer uniquement les assignations legacy à cet employé
        },
        (payload) => {
          const newIncident = payload.new as any
          const oldIncident = payload.old as any
          
          // Vérifier si c'est une nouvelle assignation (assigned_to change de null à staffId)
          const isNewAssignment = 
            payload.eventType === "UPDATE" &&
            oldIncident?.assigned_to !== staffId &&
            newIncident?.assigned_to === staffId ||
            payload.eventType === "INSERT" &&
            newIncident?.assigned_to === staffId

          if (isNewAssignment && newIncident?.id) {
            setBadgeAlert(true)
            setNewTaskIds((prev) => new Set(prev).add(newIncident.id))
            
            // Vibrer si l'API de vibration est disponible
            if (navigator.vibrate) {
              navigator.vibrate([100, 50, 100])
            }
            
            // Notification visuelle
            toast({
              title: "Nouvelle tâche assignée",
              description: `Vous avez une nouvelle tâche à traiter.`,
            })
          }
          
          // Rafraîchir les incidents pour mettre à jour les statuts
          fetchIncidents()
        }
      )
      .subscribe()
    
    return () => {
      supabase.removeChannel(channelAssignees)
      supabase.removeChannel(channelIncidents)
    }
  }, [staffId])

  const fetchAll = async () => {
    setLoading(true)
    await fetchStaff()
    setLoading(false)
  }

  const fetchStaff = async () => {
    if (!staffId) return
    const supabase = createClient()
    const { data } = await supabase
      .from("staff")
      .select("*")
      .eq("id", staffId)
      .maybeSingle()
    if (data) {
      setStaff(data)
      // Passer data directement pour éviter le problème de state asynchrone
      await fetchIncidents(data)
    }
  }

  const fetchIncidents = async (staffData?: Staff | null) => {
    const target = staffData || staff
    if (!staffId || !target) return
    const supabase = createClient()
    const poleName = (target.pole || "").toString().trim()
    const poleId = target.pole_id

    // Système d'assignation manuelle et automatique
    // L'employé DOIT voir les tâches si:
    // 1. Elle lui est personnellement assignée (via incident_assignees OU assigned_to legacy) - ASSIGNATION MANUELLE
    // 2. OU elle appartient à son pôle et n'a AUCUN assigné (ni dans incident_assignees ni assigned_to) - ASSIGNATION AUTOMATIQUE
    
    try {
      const allIncidents: Incident[] = []
      
      // Requête 1: Tâches assignées à cet employé via incident_assignees
      const { data: assigneesData, error: assigneesError } = await supabase
        .from("incident_assignees")
        .select(`
          incident_id,
          incident:incident_id (*)
        `)
        .eq("staff_id", staffId)

      const assignedIncidentIds = new Set<string>()
      
      if (!assigneesError && assigneesData) {
        assigneesData.forEach((item: any) => {
          if (item.incident && 
              item.incident.is_active === true && 
              (item.incident.status === "OPEN" || item.incident.status === "IN_PROGRESS")) {
            allIncidents.push(item.incident)
            assignedIncidentIds.add(item.incident.id)
          }
        })
      }

      // Fallback : vérifier aussi assigned_to legacy pour compatibilité (si pas déjà dans la liste)
      const { data: assignedLegacyData, error: assignedLegacyError } = await supabase
        .from("incidents")
        .select("*")
        .eq("is_active", true)
        .eq("assigned_to", staffId)
        .in("status", ["OPEN", "IN_PROGRESS"])
        .order("created_at", { ascending: false })

      if (!assignedLegacyError && assignedLegacyData) {
        // Filtrer localement pour éviter les doublons avec ceux déjà récupérés via incident_assignees
        const newLegacyIncidents = assignedLegacyData.filter(inc => !assignedIncidentIds.has(inc.id))
        allIncidents.push(...newLegacyIncidents)
      }

      // Requête 2: Tâches du pôle non assignées (assignation automatique) - uniquement OPEN
      // Un incident est "non assigné" s'il n'a aucun assigné dans incident_assignees ET assigned_to IS NULL
      if (poleId || poleName) {
        const allPoleIncidents: Incident[] = []
        
        // Récupérer tous les IDs d'incidents qui ont des assignés dans incident_assignees
        const { data: allAssignedIncidents } = await supabase
          .from("incident_assignees")
          .select("incident_id")
        
        const assignedIncidentIdsSet = new Set(
          allAssignedIncidents?.map((a: any) => a.incident_id) || []
        )

        // Requête 2a: Incidents avec pole_id correspondant et non assignés
        if (poleId) {
          const { data: poleIdData, error: poleIdError } = await supabase
            .from("incidents")
            .select("*")
            .eq("is_active", true)
            .eq("status", "OPEN")
            .eq("pole_id", poleId)
            .order("created_at", { ascending: false })

          if (!poleIdError && poleIdData) {
            // Filtrer : pas de assignés ET pas dans les incidents déjà assignés
            const unassigned = poleIdData.filter(inc => 
              !inc.assigned_to && !assignedIncidentIdsSet.has(inc.id)
            )
            allPoleIncidents.push(...unassigned)
          }
        }

        // Requête 2b: Incidents avec pole legacy correspondant (pour gérer pole_id = NULL)
        if (poleName) {
          const { data: poleNameData, error: poleNameError } = await supabase
            .from("incidents")
            .select("*")
            .eq("is_active", true)
            .eq("status", "OPEN")
            .eq("pole", poleName)
            .order("created_at", { ascending: false })

          if (!poleNameError && poleNameData) {
            // Filtrer : pas de assignés ET pas dans les incidents déjà assignés
            const unassigned = poleNameData.filter(inc => 
              !inc.assigned_to && !assignedIncidentIdsSet.has(inc.id)
            )
            // Éviter les doublons entre les deux requêtes
            const existingIds = new Set(allPoleIncidents.map((inc) => inc.id))
            const newIncidents = unassigned.filter((inc) => !existingIds.has(inc.id))
            allPoleIncidents.push(...newIncidents)
          }
        }

        // Ajouter les incidents du pôle en évitant les doublons avec les incidents assignés
        const assignedIds = new Set(allIncidents.map((inc) => inc.id))
        const newPoleIncidents = allPoleIncidents.filter((inc) => !assignedIds.has(inc.id))
        allIncidents.push(...newPoleIncidents)
      }

      // Trier par date de création (plus récent en premier)
      allIncidents.sort((a, b) => {
        const dateA = new Date(a.created_at).getTime()
        const dateB = new Date(b.created_at).getTime()
        return dateB - dateA
      })

      setIncidents(allIncidents)
    } catch (error) {
      clientLogger.error("staff fetchIncidents", error)
      setIncidents([])
    }
  }

  const updateStatus = async (id: string, status: StatusKey) => {
    const supabase = createClient()
    await supabase.from("incidents").update({ status, assigned_to: staffId }).eq("id", id)
    fetchIncidents()
    toast({
      title: status === "IN_PROGRESS" ? "Tâche démarrée" : "Tâche terminée",
      description: status === "IN_PROGRESS" ? "Incident pris en charge." : "Incident clôturé.",
    })
  }

  const cards = useMemo(() => incidents, [incidents])

  return (
    <div className="min-h-screen bg-slate-50 px-4 py-6">
      <div className="mx-auto w-full max-w-md space-y-5">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs uppercase tracking-wide text-slate-500">Vue équipe</p>
            <h1 className="text-2xl font-bold text-slate-900">{staff ? `${staff.first_name} ${staff.last_name}` : "Chargement..."}</h1>
            <div className="mt-1 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700 ring-1 ring-emerald-100">
              <Flame className="h-3 w-3" />
              {staff?.pole || "Pôle"}
            </div>
          </div>
          {badgeAlert && <span className="h-3 w-3 rounded-full bg-red-500 animate-pulse" aria-label="nouvelle assignation" />}
        </div>

        {loading ? (
          <div className="space-y-3">
            {Array.from({ length: 4 }).map((_, i) => (
              <Skeleton key={i} className="h-28 rounded-2xl" />
            ))}
          </div>
        ) : cards.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 bg-white p-6 text-center text-slate-600">
            <div className="text-lg font-semibold text-slate-900 mb-1">Toutes les tâches sont terminées.</div>
            <div className="text-sm text-slate-500">Beau travail ! 🌿</div>
          </div>
        ) : (
          <div className="space-y-3">
            {cards.map((incident) => {
              const statusKey = (incident.status || "OPEN").toUpperCase() as StatusKey
              const priorityKey = (incident.priority || "Medium") as PriorityKey
              const isNew = newTaskIds.has(incident.id)
              return (
                <motion.div
                  key={incident.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0, x: badgeAlert ? [0, -2, 2, -2, 2, 0] : 0 }}
                  className={`rounded-3xl bg-white p-6 shadow-sm border ${
                    isNew ? "border-emerald-200 shadow-[0_10px_30px_rgba(16,185,129,0.15)]" : "border-slate-200"
                  }`}
                >
                  {/* Lieu - Priorité 1 */}
                  <div className="flex items-center justify-between mb-4">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <MapPin className="h-4 w-4" />
                      <span className="font-semibold text-slate-900">{incident.location || "Lieu"}</span>
                    </div>
                    <div className="flex items-center gap-2">
                      {isNew && (
                        <span className="text-[10px] px-2 py-1 rounded-full bg-emerald-100 text-emerald-700 border border-emerald-200">
                          Nouveau
                        </span>
                      )}
                      <span className={`text-[11px] px-2 py-1 rounded-full ${priorityBadge[priorityKey]}`}>
                        {priorityKey}
                      </span>
                      <span className={`text-[11px] px-2 py-1 rounded-full ${statusGlow[statusKey]}`}>{statusKey}</span>
                    </div>
                  </div>

                  {/* Description en majesté - text-2xl font-semibold */}
                  <p className="text-2xl font-semibold text-slate-900 mb-6 leading-tight">
                    {incident.description || "Incident signalé"}
                  </p>

                  {/* Actions tactiles - Gros boutons */}
                  <div className="flex gap-3">
                    {statusKey === "OPEN" && (
                      <Button
                        className="flex-1 h-14 text-lg font-bold bg-emerald-600 hover:bg-emerald-700 shadow-lg hover:shadow-xl transition-all"
                        onClick={() => updateStatus(incident.id, "IN_PROGRESS")}
                      >
                        Prendre en charge
                      </Button>
                    )}
                    {statusKey === "IN_PROGRESS" && (
                      <Button
                        className="flex-1 h-14 text-lg font-bold bg-emerald-600 hover:bg-emerald-700 shadow-lg hover:shadow-xl transition-all"
                        onClick={() => updateStatus(incident.id, "RESOLVED")}
                      >
                        Terminer
                      </Button>
                    )}
                  </div>
                </motion.div>
              )
            })}
          </div>
        )}

        <AnimatePresence>
          {badgeAlert && (
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 10 }}
              className="flex items-center gap-2 rounded-xl bg-white border border-slate-200 p-3 shadow-sm"
            >
              <BadgeInfo className="h-4 w-4 text-red-500" />
              <div className="text-sm text-slate-700">Nouvel incident dans ton pôle</div>
              <button className="ml-auto text-xs text-emerald-700" onClick={() => setBadgeAlert(false)}>
                OK
              </button>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
      <Toaster />
    </div>
  )
}
