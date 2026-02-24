"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import Image from "next/image"
import { Clock, UserPlus } from "lucide-react"
import { Incident, Staff } from "@/lib/types"
import { getDisplayLocation } from "@/lib/incident-utils"
import { PoleBadge } from "./pole-badge"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Button } from "@/components/ui/button"

interface IncidentFlowCardProps {
  incident: Incident
  onClick: () => void
}

// Type partiel pour les données staff minimales
interface StaffBasic {
  id: string
  first_name: string
  last_name: string
}

export function IncidentFlowCard({ incident, onClick }: IncidentFlowCardProps) {
  const [assignedStaff, setAssignedStaff] = useState<StaffBasic | null>(null)

  // Charger les données staff pour l'incident assigné
  useEffect(() => {
    const fetchStaffData = async () => {
      if (!incident.assigned_to) {
        setAssignedStaff(null)
        return
      }

      try {
        const supabase = createClient()
        const { data } = await supabase
          .from("staff")
          .select("id, first_name, last_name")
          .eq("id", incident.assigned_to)
          .eq("is_active", true)
          .maybeSingle()

        if (data) {
          setAssignedStaff({
            id: data.id,
            first_name: data.first_name,
            last_name: data.last_name,
          })
        } else {
          setAssignedStaff(null)
        }
      } catch (error) {
        clientLogger.error("incident-flow-card fetchStaff", error)
      }
    }

    fetchStaffData()
  }, [incident.assigned_to])

  const date = new Date(incident.created_at)
  const timeStr = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })
  const isNew = (incident.status || "").toString().toUpperCase() === "OPEN"
  const displayLocation = getDisplayLocation(incident, {})
  
  // Description en majesté - ne pas tronquer, garder le texte complet
  const description = incident.description || "Aucune description"

  const staffInitials = assignedStaff 
    ? `${(assignedStaff.first_name || "")[0] || ""}${(assignedStaff.last_name || "")[0] || ""}`.toUpperCase() || "?"
    : null
  const staffName = assignedStaff 
    ? `${assignedStaff.first_name || ""} ${assignedStaff.last_name || ""}`.trim()
    : null

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      onClick={onClick}
      className="group cursor-pointer rounded-3xl border border-slate-100 bg-white p-6 shadow-sm transition-all hover:shadow-xl"
    >
      <div className="flex items-start gap-4">
        {/* Photo thumbnail */}
        {incident.photo_url ? (
          <div className="relative h-16 w-16 flex-shrink-0 overflow-hidden rounded-lg bg-slate-100">
            <Image
              src={incident.photo_url}
              alt={`Incident - ${displayLocation}`}
              fill
              className="object-cover"
            />
          </div>
        ) : (
          <div className="h-16 w-16 flex-shrink-0 rounded-lg bg-slate-100 flex items-center justify-center">
            <span className="text-xs text-slate-400">Pas de photo</span>
          </div>
        )}

        {/* Content - Hiérarchie visuelle améliorée */}
        <div className="flex-1 min-w-0">
          {/* 1. Le Lieu (Où) - Priorité 1 */}
          <div className="flex items-center gap-2 mb-2">
            <span className="text-xl font-semibold text-slate-700">
              {displayLocation}
            </span>
            <PoleBadge pole={incident.pole} />
            {isNew && (
              <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-xs font-medium text-emerald-700">
                Nouveau
              </span>
            )}
          </div>

          {/* 2. La Description (Quoi - Priorité Max) - Typographie plus grande et contrastée */}
          <p className="text-lg font-medium text-slate-900 mb-3 leading-relaxed line-clamp-2">
            {description}
          </p>

          {/* 3. Le Statut/Priorité & Assigné (Urgence) - Priorité 3 */}
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div className="flex items-center gap-2 flex-wrap">
              {incident.assigned_to && staffName ? (
                <div className="flex items-center gap-2">
                  <div className="h-7 w-7 rounded-full bg-emerald-50 text-emerald-700 flex items-center justify-center font-semibold text-xs border border-emerald-200">
                    {staffInitials}
                  </div>
                  <span className="text-sm text-slate-600">{staffName}</span>
                </div>
              ) : (
                <Button
                  variant="ghost"
                  size="sm"
                  className="text-xs text-slate-500 hover:text-slate-700 h-auto py-1 px-2"
                  onClick={(e) => {
                    e.stopPropagation()
                    // Ne rien faire pour l'instant - peut être étendu plus tard
                  }}
                >
                  <UserPlus className="h-3 w-3 mr-1" />
                  Assigner
                </Button>
              )}
            </div>
            <div className="flex items-center gap-1 text-xs text-slate-500">
              <Clock className="h-3 w-3" />
              <span>{timeStr}</span>
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  )
}

