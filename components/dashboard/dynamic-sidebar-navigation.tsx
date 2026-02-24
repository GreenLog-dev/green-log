"use client"

import { useEffect, useState } from "react"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Flag, Building2, Wrench, Home, Settings } from "lucide-react"
import * as LucideIcons from "lucide-react"
import { Pole } from "@/lib/types"

export interface PoleWithCount {
  pole: string
  label: string
  icon: React.ComponentType<{ className?: string }>
  href: string
  incidentCount?: number
}

// Mapping des icônes disponibles (fallback si l'icône n'est pas trouvée)
const ICON_MAP: Record<string, React.ComponentType<{ className?: string }>> = {
  Flag,
  Building2,
  Wrench,
  Home,
  Settings,
}

// Fonction pour obtenir une icône par son nom
function getIconByName(iconName: string | null): React.ComponentType<{ className?: string }> {
  if (!iconName) return Flag
  
  // Essayer de récupérer l'icône depuis Lucide React
  const IconComponent = (LucideIcons as any)[iconName] || ICON_MAP[iconName]
  return IconComponent || Flag
}

export function useDynamicPoles(clubId: string) {
  const [poles, setPoles] = useState<PoleWithCount[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!clubId) {
      setPoles([])
      setLoading(false)
      return
    }
    const fetchPoles = async () => {
      try {
        const supabase = createClient()
        
        // Récupérer les pôles actifs depuis la table poles
        const { data: polesData, error: polesError } = await supabase
          .from("poles")
          .select("*")
          .eq("club_id", clubId)
          .eq("is_active", true)
          .order("display_order")
          .order("name")

        if (polesError) throw polesError

        // Si aucun pôle trouvé, retourner un tableau vide (ne pas utiliser de valeurs par défaut)
        if (!polesData || polesData.length === 0) {
          setPoles([])
          setLoading(false)
          return
        }

        const poleIds = polesData.map(p => p.id)
        const poleNameToId = polesData.reduce<Record<string, string>>((acc, pole) => {
          acc[pole.name.toUpperCase()] = pole.id
          return acc
        }, {})

        // Récupérer les catégories actives pour faire le lien avec les incidents dépourvus de pole_id
        const { data: categories } = await supabase
          .from("categories")
          .select("id, pole_id")
          .eq("club_id", clubId)
          .eq("is_active", true)
          .in("pole_id", poleIds)

        const categoryPoleMap = (categories || []).reduce<Record<string, string>>((acc, category) => {
          if (category.id && category.pole_id) {
            acc[category.id] = category.pole_id
          }
          return acc
        }, {})

        // Récupérer l'ensemble des incidents ouverts et compter par pôle en utilisant les fallbacks disponibles
        let incidentCounts: Record<string, number> = {}
        const { data: incidents } = await supabase
          .from("incidents")
          .select("category_id, status, pole_id, pole")
          .eq("club_id", clubId)
          .in("status", ["OPEN", "IN_PROGRESS", "WAITING_PARTS"])

        incidents?.forEach((inc) => {
          const poleId =
            inc.pole_id ||
            (inc.category_id ? categoryPoleMap[inc.category_id] : undefined) ||
            (inc.pole ? poleNameToId[inc.pole.toUpperCase()] : undefined)

          if (poleId && poleIds.includes(poleId)) {
            incidentCounts[poleId] = (incidentCounts[poleId] || 0) + 1
          }
        })

        // Construire la liste des pôles avec leurs métadonnées
        const polesList: PoleWithCount[] = polesData
          .map((pole: Pole) => ({
            pole: pole.name,
            label: pole.label,
            icon: getIconByName(pole.icon),
            href: `/department/${pole.name.toLowerCase()}`,
            incidentCount: incidentCounts[pole.id] || 0
          }))

        setPoles(polesList)
      } catch (error) {
        clientLogger.error("dynamic-sidebar fetchPoles", error)
        // En cas d'erreur, retourner un tableau vide (ne pas utiliser de valeurs par défaut)
        setPoles([])
      } finally {
        setLoading(false)
      }
    }

    fetchPoles()

    // Abonnement temps réel pour mettre à jour les pôles et les compteurs
    const supabase = createClient()
    const channelPoles = supabase
      .channel("poles-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "poles",
          filter: `club_id=eq.${clubId}`,
        },
        () => {
          fetchPoles()
        }
      )
      .subscribe()

    const channelIncidents = supabase
      .channel("poles-incidents-changes")
      .on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table: "incidents",
        },
        () => {
          fetchPoles()
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channelPoles)
      supabase.removeChannel(channelIncidents)
    }
  }, [clubId])

  return { poles, loading }
}
