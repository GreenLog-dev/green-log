"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { formatDistanceToNow } from "date-fns"
import { fr } from "date-fns/locale"
import { Incident } from "@/lib/types"
import { cn } from "@/lib/utils"
import { getDisplayLocation } from "@/lib/incident-utils"
import { PoleBadge } from "./pole-badge"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"

interface ActivityFeedProps {
  incidents: Incident[]
  onIncidentClick?: (incident: Incident) => void
}

export function ActivityFeed({ incidents, onIncidentClick }: ActivityFeedProps) {
  const [locationsMap, setLocationsMap] = useState<Record<string, string>>({})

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
        clientLogger.error("activity-feed fetchLocations", error)
        setLocationsMap({})
      }
    }

    fetchLocations()
  }, [incidents])

  const getActivityLabel = (incident: Incident) => {
    const location = getDisplayLocation(incident, locationsMap)
    const category = incident.category || "Incident"
    const status = (incident.status || "").toString().toUpperCase()
    
    if (status === "RESOLVED") {
      return `Réparation terminée à ${location}`
    }
    if (status === "IN_PROGRESS") {
      return `Traitement en cours à ${location} - ${category}`
    }
    if (status === "WAITING_PARTS") {
      return `En attente de pièces à ${location} - ${category}`
    }
    return `Nouveau signalement à ${location} - ${category}`
  }


  return (
    <div className="space-y-2">
      {incidents.length === 0 ? (
        <div className="text-center py-12 text-slate-500">
          <p>Aucune activité récente</p>
        </div>
      ) : (
        incidents
          .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
          .slice(0, 50)
          .map((incident, index) => {
            const timeAgo = formatDistanceToNow(new Date(incident.created_at), {
              addSuffix: true,
              locale: fr,
            })
            const status = (incident.status || "").toString().toUpperCase()

            return (
              <motion.div
                key={incident.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: index * 0.01 }}
                className="flex items-start gap-4 p-4 hover:bg-[#F9FAFB] transition-colors cursor-pointer rounded-3xl border border-slate-100 bg-white shadow-sm hover:shadow-xl mb-2"
                onClick={() => onIncidentClick?.(incident)}
              >
                <div className={cn(
                  "mt-1 h-2 w-2 rounded-full flex-shrink-0",
                  status === "RESOLVED" && "bg-emerald-500",
                  status === "IN_PROGRESS" && "bg-blue-500",
                  status === "WAITING_PARTS" && "bg-amber-500",
                  status === "OPEN" && "bg-slate-300"
                )} />
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-medium text-[#111827] leading-relaxed">
                    {getActivityLabel(incident)}
                  </p>
                  {incident.description && (
                    <p className="text-xs text-slate-600 mt-1 line-clamp-1">
                      {incident.description}
                    </p>
                  )}
                  <div className="flex items-center gap-4 mt-2 text-xs text-slate-500">
                    <span>{timeAgo}</span>
                    <PoleBadge pole={incident.pole} />
                  </div>
                </div>
              </motion.div>
            )
          })
      )}
    </div>
  )
}
