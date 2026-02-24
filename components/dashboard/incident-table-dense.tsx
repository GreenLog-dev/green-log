"use client"

import { useEffect, useState, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { format } from "date-fns"
import { fr } from "date-fns/locale"
import { Incident, Staff } from "@/lib/types"
import { cn } from "@/lib/utils"
import { getDisplayLocation } from "@/lib/incident-utils"
import { PriorityBadge } from "./priority-badge"
import { PoleBadge } from "./pole-badge"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"
import { UserPlus, Loader2, CheckCircle2 } from "lucide-react"

interface IncidentTableDenseProps {
  incidents: Incident[]
  onIncidentClick?: (incident: Incident) => void
  onAssignmentChange?: () => void // Callback après assignation
}

// Type partiel pour les données staff minimales
interface StaffBasic {
  id: string
  first_name: string
  last_name: string
}

interface StaffLight {
  id: string
  first_name: string
  last_name: string
  role: string | null
  role_type: string | null
}

export function IncidentTableDense({ incidents, onIncidentClick, onAssignmentChange }: IncidentTableDenseProps) {
  const [assigneesMap, setAssigneesMap] = useState<Record<string, StaffBasic[]>>({}) // incident_id -> array of staff
  const [openAssignMenu, setOpenAssignMenu] = useState<string | null>(null) // ID de l'incident avec menu ouvert
  const [loadingStaff, setLoadingStaff] = useState(false)
  const [staffList, setStaffList] = useState<StaffLight[]>([])
  const [assigningTo, setAssigningTo] = useState<string | null>(null) // ID de l'incident en cours d'assignation
  const [selectedStaffIds, setSelectedStaffIds] = useState<Record<string, Set<string>>>({}) // incident_id -> Set of staff IDs sélectionnés
  const menuRefs = useRef<Record<string, HTMLDivElement | null>>({}) // Refs pour les menus par incident
  const [locationsMap, setLocationsMap] = useState<Record<string, string>>({}) // location_id -> location name

  // Charger les locations depuis location_id
  useEffect(() => {
    const fetchLocations = async () => {
      if (incidents.length === 0) {
        setLocationsMap({})
        return
      }

      try {
        const supabase = createClient()
        const locationIds = incidents
          .map(inc => inc.location_id)
          .filter((id): id is string => !!id)
        
        if (locationIds.length === 0) {
          setLocationsMap({})
          return
        }

        const { data: locationsData, error } = await supabase
          .from("locations")
          .select("id, name")
          .in("id", locationIds)

        if (error) throw error

        const map: Record<string, string> = {}
        locationsData?.forEach((loc) => {
          if (loc.id && loc.name) {
            map[loc.id] = loc.name
          }
        })
        setLocationsMap(map)
      } catch (error) {
        clientLogger.error("incident-table-dense fetchLocations", error)
        setLocationsMap({})
      }
    }

    fetchLocations()
  }, [incidents])

  // Charger les assignés depuis incident_assignees
  useEffect(() => {
    const fetchAssigneesData = async () => {
      if (incidents.length === 0) {
        setAssigneesMap({})
        return
      }

      try {
        const supabase = createClient()
        const incidentIds = incidents.map((inc) => inc.id)
        
        // Récupérer tous les assignés pour ces incidents
        const { data: assigneesData, error } = await supabase
          .from("incident_assignees")
          .select(`
            incident_id,
            staff_id,
            staff:staff_id (
              id,
              first_name,
              last_name
            )
          `)
          .in("incident_id", incidentIds)

        if (error) throw error

        // Organiser par incident_id
        const map: Record<string, StaffBasic[]> = {}
        assigneesData?.forEach((assignment: any) => {
          if (!assignment.staff) return
          const staff: StaffBasic = {
            id: assignment.staff.id,
            first_name: assignment.staff.first_name,
            last_name: assignment.staff.last_name,
          }
          if (!map[assignment.incident_id]) {
            map[assignment.incident_id] = []
          }
          map[assignment.incident_id].push(staff)
        })
        setAssigneesMap(map)
      } catch (error) {
        clientLogger.error("incident-table-dense fetchAssignees", error)
        setAssigneesMap({})
      }
    }

    fetchAssigneesData()
  }, [incidents])

  const getStatusLabel = (status: string) => {
    const normalized = (status || "").toUpperCase()
    switch(normalized) {
      case "OPEN":
        return "Ouvert"
      case "IN_PROGRESS":
        return "En cours"
      case "WAITING_PARTS":
        return "En attente de pièces"
      case "RESOLVED":
        return "Résolu"
      case "ARCHIVED":
        return "Archivé"
      default:
        return status
    }
  }

  const getAssigneesForIncident = (incidentId: string): StaffBasic[] => {
    return assigneesMap[incidentId] || []
  }

  // Charger la liste du staff pour un incident
  const loadStaffForIncident = async (incident: Incident) => {
    if (!incident.pole && !incident.pole_id) {
      setStaffList([])
      return
    }
    
    setLoadingStaff(true)
    try {
      const supabase = createClient()
      
      // Construire la requête en fonction de pole_id ou pole legacy
      let query = supabase
        .from("staff")
        .select("id, first_name, last_name, role, role_type")
        .eq("club_id", incident.club_id)
        .eq("is_active", true)

      // Si pole_id existe, filtrer par pole_id OU pole = "ALL"
      if (incident.pole_id) {
        query = query.or(`pole_id.eq.${incident.pole_id},pole.eq.ALL`)
      } else if (incident.pole) {
        // Sinon utiliser le pole legacy
        query = query.in("pole", [incident.pole, "ALL"])
      } else {
        setStaffList([])
        return
      }

      const { data } = await query.order("last_name")
      setStaffList(data || [])
    } catch (error) {
      clientLogger.error("incident-table-dense loadStaff", error)
      setStaffList([])
    } finally {
      setLoadingStaff(false)
    }
  }

  // Ouvrir le menu d'assignation
  const handleOpenAssignMenu = async (incident: Incident, e: React.MouseEvent) => {
    e.stopPropagation()
    if (openAssignMenu === incident.id) {
      setOpenAssignMenu(null)
    } else {
      setOpenAssignMenu(incident.id)
      await loadStaffForIncident(incident)
      // Pré-remplir les sélections avec les assignés actuels
      const currentAssignees = getAssigneesForIncident(incident.id)
      setSelectedStaffIds(prev => ({
        ...prev,
        [incident.id]: new Set(currentAssignees.map(a => a.id))
      }))
    }
  }

  // Toggle sélection d'un membre du staff (multi-sélection)
  const handleToggleStaffSelection = (incidentId: string, staffId: string) => {
    setSelectedStaffIds(prev => {
      const current = prev[incidentId] || new Set<string>()
      const newSelected = new Set(current)
      if (newSelected.has(staffId)) {
        newSelected.delete(staffId)
      } else {
        newSelected.add(staffId)
      }
      return {
        ...prev,
        [incidentId]: newSelected
      }
    })
  }

  // Assigner tous les membres sélectionnés
  const handleConfirmAssignments = async (incidentId: string) => {
    const currentSelected = selectedStaffIds[incidentId] || new Set<string>()
    if (currentSelected.size === 0) {
      setOpenAssignMenu(null)
      return
    }

    setAssigningTo(incidentId)
    try {
      const supabase = createClient()
      const incident = incidents.find(inc => inc.id === incidentId)
      
      // Assigner tous les membres sélectionnés
      const staffIdsArray = Array.from(currentSelected)
      
      // Insérer tous les assignements - on utilise insert avec gestion des conflits
      // car upsert batch peut avoir des problèmes avec la contrainte UNIQUE composite
      const insertPromises = staffIdsArray.map(async (staffId) => {
        const { error } = await supabase
          .from("incident_assignees")
          .insert({
            incident_id: incidentId,
            staff_id: staffId,
          })
        
        // Ignorer les erreurs de doublons (23505 = violation contrainte unique)
        if (error && error.code !== "23505") {
          throw error
        }
      })
      
      await Promise.all(insertPromises)

      // Mettre à jour assigned_to (premier sélectionné) et statut dans incidents
      if (incident && (!incident.assigned_to || incident.status === "OPEN")) {
        const { error: updateError } = await supabase
          .from("incidents")
          .update({
            assigned_to: staffIdsArray[0],
            status: "IN_PROGRESS",
          })
          .eq("id", incidentId)
        if (updateError) throw updateError
      }
      
      setOpenAssignMenu(null)
      setSelectedStaffIds(prev => {
        const updated = { ...prev }
        delete updated[incidentId]
        return updated
      })

      // Notifier les employés assignés par WhatsApp
      fetch(`/api/incidents/${incidentId}/notify-assignees`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffIds: staffIdsArray, assignedBy: "le directeur" }),
      }).catch((err) => clientLogger.error("incident-table-dense notify-assignees", err))

      onAssignmentChange?.()
    } catch (error) {
      clientLogger.error("incident-table-dense assign", error)
    } finally {
      setAssigningTo(null)
    }
  }

  // Retirer un membre du staff
  const handleUnassign = async (incidentId: string, staffId: string, e?: React.MouseEvent) => {
    e?.stopPropagation()
    try {
      const supabase = createClient()
      
      // Supprimer de incident_assignees
      const { error: deleteError } = await supabase
        .from("incident_assignees")
        .delete()
        .eq("incident_id", incidentId)
        .eq("staff_id", staffId)
      
      if (deleteError) throw deleteError

      // Compter les assignés restants pour mettre à jour assigned_to
      const { data: remainingAssignees } = await supabase
        .from("incident_assignees")
        .select("staff_id")
        .eq("incident_id", incidentId)

      if (remainingAssignees && remainingAssignees.length > 0) {
        // Mettre assigned_to au premier assigné restant
        const { error: updateError } = await supabase
          .from("incidents")
          .update({ assigned_to: remainingAssignees[0].staff_id })
          .eq("id", incidentId)
        if (updateError) throw updateError
      } else {
        // Plus personne assigné - remettre assigned_to à NULL
        const { error: updateError } = await supabase
          .from("incidents")
          .update({ assigned_to: null })
          .eq("id", incidentId)
        if (updateError) throw updateError
      }
      
      onAssignmentChange?.()
    } catch (error) {
      clientLogger.error("incident-table-dense unassign", error)
    }
  }

  // Fermer le menu quand on clique en dehors
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (!openAssignMenu) return
      
      const menuRef = menuRefs.current[openAssignMenu]
      const target = event.target as HTMLElement
      
      // Vérifier si le clic est à l'intérieur du menu ou sur le bouton "Assigner"
      if (menuRef && !menuRef.contains(target) && !target.closest('[data-assign-button]')) {
        setOpenAssignMenu(null)
      }
    }

    if (openAssignMenu) {
      // Petit délai pour éviter que le clic qui ouvre le menu le ferme immédiatement
      setTimeout(() => {
        document.addEventListener("mousedown", handleClickOutside)
      }, 100)
    }

    return () => {
      document.removeEventListener("mousedown", handleClickOutside)
    }
  }, [openAssignMenu])

  if (incidents.length === 0) {
    return (
      <div className="text-center py-12 text-slate-500">
        <p>Aucun incident</p>
      </div>
    )
  }

  return (
    <div className="overflow-x-auto">
      <table className="w-full">
        <thead>
          <tr className="border-b border-[#E5E7EB]">
            <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
              Statut
            </th>
            <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
              Où
            </th>
            <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
              Quoi
            </th>
            <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
              Priorité
            </th>
            <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
              Qui
            </th>
            <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
              Date
            </th>
            <th className="px-6 py-4 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
              Ticket
            </th>
          </tr>
        </thead>
        <tbody className="bg-white divide-y divide-[#E5E7EB]">
          {incidents.map((incident, index) => (
            <motion.tr
              key={incident.id}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: index * 0.01 }}
              className="hover:bg-[#F9FAFB] cursor-pointer transition-colors border-b border-[#E5E7EB]"
              onClick={() => onIncidentClick?.(incident)}
            >
              <td className="px-6 py-4 whitespace-nowrap">
                <div className="flex items-center gap-2.5">
                  <div className="flex items-center gap-2">
                    <div className={cn(
                      "h-2 w-2 rounded-full",
                      incident.status === "RESOLVED" && "bg-emerald-500",
                      incident.status === "IN_PROGRESS" && "bg-blue-500",
                      incident.status === "WAITING_PARTS" && "bg-amber-500",
                      incident.status === "OPEN" && "bg-slate-300"
                    )} />
                    <span className="text-sm text-[#111827] font-medium">
                      {getStatusLabel(incident.status)}
                    </span>
                  </div>
                </div>
              </td>
              <td className="px-6 py-4">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-[#111827]">
                    {getDisplayLocation(incident, locationsMap)}
                  </span>
                  <PoleBadge pole={incident.pole} />
                </div>
              </td>
              <td className="px-6 py-4">
                <div className="max-w-md">
                  <p className="text-sm font-medium text-[#111827]">
                    {incident.category || "Incident"}
                  </p>
                  {incident.description && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                      {incident.description}
                    </p>
                  )}
                </div>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <PriorityBadge priority={incident.priority} />
              </td>
              <td className="px-6 py-4 whitespace-nowrap relative">
                {(() => {
                  const assignees = getAssigneesForIncident(incident.id)
                  if (assignees.length > 0) {
                    // Afficher les avatars (max 3) + compteur si plus
                    const visibleAssignees = assignees.slice(0, 3)
                    const remainingCount = assignees.length - 3
                    
                    return (
                      <div className="flex items-center gap-2">
                        <div className="flex -space-x-2">
                          {visibleAssignees.map((staff) => {
                            const initials = `${(staff.first_name || "")[0] || ""}${(staff.last_name || "")[0] || ""}`.toUpperCase() || "?"
                            return (
                              <div
                                key={staff.id}
                                className="h-8 w-8 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-semibold text-xs border-2 border-white shadow-sm"
                                title={`${staff.first_name} ${staff.last_name}`}
                              >
                                {initials}
                              </div>
                            )
                          })}
                          {remainingCount > 0 && (
                            <div className="h-8 w-8 rounded-full bg-slate-100 text-slate-600 flex items-center justify-center font-semibold text-xs border-2 border-white shadow-sm">
                              +{remainingCount}
                            </div>
                          )}
                        </div>
                        {assignees.length === 1 && (
                          <span className="text-sm font-medium text-[#111827]">
                            {`${assignees[0].first_name} ${assignees[0].last_name}`}
                          </span>
                        )}
                        {assignees.length > 1 && (
                          <span className="text-sm font-medium text-[#111827]">
                            {assignees.length} personnes
                          </span>
                        )}
                      </div>
                    )
                  }
                  
                  // Pas d'assignés - bouton assigner
                  return (
                    <div className="relative">
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-xs text-slate-500 hover:text-slate-700 h-auto py-1 px-2"
                      data-assign-button
                      onClick={(e) => handleOpenAssignMenu(incident, e)}
                      disabled={assigningTo === incident.id}
                    >
                      <UserPlus className="h-3 w-3 mr-1" />
                      Assigner
                    </Button>
                    
                    {/* Menu d'assignation rapide */}
                    <AnimatePresence>
                      {openAssignMenu === incident.id && (
                        <motion.div
                          ref={(el) => {
                            if (el) menuRefs.current[incident.id] = el
                          }}
                          initial={{ opacity: 0, y: -6, scale: 0.95 }}
                          animate={{ opacity: 1, y: 0, scale: 1 }}
                          exit={{ opacity: 0, y: -6, scale: 0.95 }}
                          transition={{ duration: 0.15 }}
                          className="absolute right-0 top-full mt-2 w-64 rounded-xl border border-slate-200 bg-white shadow-2xl p-2 z-[100]"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {loadingStaff ? (
                            <div className="flex items-center justify-center py-4 text-slate-500 text-sm">
                              <Loader2 className="h-4 w-4 animate-spin mr-2" />
                              Chargement...
                            </div>
                          ) : staffList.length === 0 ? (
                            <div className="py-3 text-sm text-slate-500 text-center">
                              Aucun membre pour ce pôle
                            </div>
                          ) : (
                            <>
                              <div className="space-y-1 max-h-56 overflow-y-auto">
                                {staffList.map((member) => {
                                  const initials = `${(member.first_name || "").charAt(0)}${(member.last_name || "").charAt(0)}`.toUpperCase()
                                  const currentSelected = selectedStaffIds[incident.id] || new Set<string>()
                                  const isSelected = currentSelected.has(member.id)
                                  return (
                                    <button
                                      key={member.id}
                                      onClick={(e) => {
                                        e.stopPropagation()
                                        e.preventDefault()
                                        handleToggleStaffSelection(incident.id, member.id)
                                      }}
                                      className={cn(
                                        "w-full flex items-center gap-2 rounded-lg border transition-all p-2 text-left",
                                        isSelected 
                                          ? "border-emerald-300 bg-emerald-50 hover:bg-emerald-100" 
                                          : "border-slate-200 bg-white hover:bg-slate-50"
                                      )}
                                    >
                                      <div className={cn(
                                        "h-8 w-8 rounded-full flex items-center justify-center font-semibold text-xs flex-shrink-0",
                                        isSelected ? "bg-emerald-500 text-white" : "bg-emerald-50 text-emerald-700"
                                      )}>
                                        {initials || "?"}
                                      </div>
                                      <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium text-slate-900 truncate">
                                          {member.first_name} {member.last_name}
                                        </p>
                                        {(member.role_type || member.role) && (
                                          <p className="text-xs text-slate-500 truncate">
                                            {member.role_type || "Staff"} {member.role ? `· ${member.role}` : ""}
                                          </p>
                                        )}
                                      </div>
                                      {isSelected && (
                                        <CheckCircle2 className="h-5 w-5 text-emerald-500 flex-shrink-0" />
                                      )}
                                    </button>
                                  )
                                })}
                              </div>
                              {(selectedStaffIds[incident.id]?.size || 0) > 0 && (
                                <div className="pt-2 mt-2 border-t border-slate-200">
                                  <Button
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      e.preventDefault()
                                      handleConfirmAssignments(incident.id)
                                    }}
                                    disabled={assigningTo === incident.id}
                                    className="w-full h-9 text-sm bg-emerald-600 hover:bg-emerald-700 text-white"
                                  >
                                    {assigningTo === incident.id ? (
                                      <>
                                        <Loader2 className="h-4 w-4 animate-spin mr-2" />
                                        Assignation...
                                      </>
                                    ) : (
                                      <>
                                        Assigner {selectedStaffIds[incident.id]?.size || 0} personne{(selectedStaffIds[incident.id]?.size || 0) > 1 ? "s" : ""}
                                      </>
                                    )}
                                  </Button>
                                </div>
                              )}
                            </>
                          )}
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </div>
                  )
                })()}
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                <span className="text-sm text-slate-600">
                  {format(new Date(incident.created_at), "dd/MM HH:mm", { locale: fr })}
                </span>
              </td>
              <td className="px-6 py-4 whitespace-nowrap">
                {incident.ticket_code ? (
                  <code className="text-xs font-mono bg-slate-50 px-2 py-1 rounded text-[#111827] border border-slate-200">
                    {incident.ticket_code}
                  </code>
                ) : (
                  <span className="text-xs text-slate-400">-</span>
                )}
              </td>
            </motion.tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
