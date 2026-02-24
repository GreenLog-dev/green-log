"use client"

import { useEffect, useMemo, useState } from "react"
import { motion } from "framer-motion"
import { Dumbbell, Coffee, Wrench, Building2, type LucideIcon } from "lucide-react"
import { PoleType } from "@/lib/types"
import { createClient } from "@/lib/supabase/client"
import { useUserContext } from "@/lib/user-context"
import { clientLogger } from "@/lib/logger-client"

interface PoleSelectorProps {
  onSelectPole: (pole: PoleType) => void
  selectedPole?: PoleType | null
}

type PoleOption = {
  id: string
  name: string
  label: string
  icon?: string | null
  description?: string | null
}


const STATIC_CONFIG: Record<
  string,
  { label: string; icon: LucideIcon; iconName: string; color: string; bgColor: string; description: string }
> = {
  SPORTIF: {
    label: "Sportif",
    icon: Dumbbell,
    iconName: "DUMBBELL",
    color: "text-emerald-600",
    bgColor: "bg-emerald-50 border-emerald-200 hover:bg-emerald-100",
    description: "Terrains, parcours, équipements sportifs",
  },
  HOSPITALITY: {
    label: "Hospitalité",
    icon: Coffee,
    iconName: "COFFEE",
    color: "text-amber-600",
    bgColor: "bg-amber-50 border-amber-200 hover:bg-amber-100",
    description: "SPA, Restaurant, Bar, Réception",
  },
  TECHNIQUE: {
    label: "Technique",
    icon: Wrench,
    iconName: "WRENCH",
    color: "text-blue-600",
    bgColor: "bg-blue-50 border-blue-200 hover:bg-blue-100",
    description: "Arrosage, éclairage, systèmes",
  },
  INFRASTRUCTURE: {
    label: "Infrastructure",
    icon: Building2,
    iconName: "BUILDING2",
    color: "text-slate-600",
    bgColor: "bg-slate-50 border-slate-200 hover:bg-slate-100",
    description: "Parking, routes, bâtiments",
  },
}

const FALLBACK_OPTIONS: PoleOption[] = Object.entries(STATIC_CONFIG).map(([name, cfg]) => ({
  id: name,
  name,
  label: cfg.label,
  icon: cfg.iconName,
  description: cfg.description,
}))

const iconMap: Record<string, LucideIcon> = {
  DUMBBELL: Dumbbell,
  COFFEE: Coffee,
  WRENCH: Wrench,
  BUILDING2: Building2,
}

const resolveIcon = (iconName?: string | null): LucideIcon => {
  if (!iconName) return Building2
  const key = iconName.toUpperCase()
  return iconMap[key] || Building2
}

export function PoleSelector({ onSelectPole, selectedPole }: PoleSelectorProps) {
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? ""
  const [poles, setPoles] = useState<PoleOption[]>([])

  useEffect(() => {
    if (!clubId) {
      setPoles([])
      return
    }
    const fetchPoles = async () => {
      try {
        const supabase = createClient()
        const { data, error } = await supabase
          .from("poles")
          .select("id, name, label, description, icon")
          .eq("club_id", clubId)
          .eq("is_active", true)
          .order("display_order", { ascending: true })

        if (error) throw error
        if (data) {
          setPoles(data)
        }
      } catch (error) {
        clientLogger.error("pole-selector fetchPoles", error)
        setPoles([])
      }
    }

    fetchPoles()
  }, [clubId])

  const options = useMemo(() => (poles.length ? poles : FALLBACK_OPTIONS), [poles])

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-6">
      {options.map((pole) => {
        const normalized = pole.name.toUpperCase()
        const config = STATIC_CONFIG[normalized]
        const Icon = resolveIcon(pole.icon || config?.iconName)
        const isSelected = (selectedPole || "").toUpperCase() === normalized
        const label = pole.label || config?.label || pole.name
        const description = pole.description || config?.description || "Pôle opérationnel"
        const colorClass = config ? config.color : "text-emerald-700"
        const bgClass = config ? config.bgColor : "bg-white border-slate-200 hover:border-emerald-100"

        return (
          <motion.button
            key={pole.id}
            onClick={() => onSelectPole(pole.name as PoleType)}
            className={`
              relative group
              rounded-xl border-2 p-6
              transition-all duration-200
              ${bgClass}
              ${isSelected ? "ring-2 ring-[#064e3b] ring-offset-2 shadow-lg scale-105" : "shadow-sm"}
              focus:outline-none focus:ring-2 focus:ring-[#064e3b] focus:ring-offset-2
            `}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <div className="flex flex-col items-center text-center space-y-3">
              <div
                className={`
                p-4 rounded-full
                ${isSelected ? "bg-[#064e3b]" : "bg-white"}
                transition-colors duration-200
              `}
              >
                <Icon
                  className={`
                  h-8 w-8
                  ${isSelected ? "text-white" : colorClass}
                  transition-colors duration-200
                `}
                />
              </div>
              
              <div>
                <h3
                  className={`
                  text-lg font-semibold mb-1
                  ${isSelected ? "text-[#064e3b]" : "text-slate-900"}
                `}
                >
                  {label}
                </h3>
                <p className="text-xs text-slate-600">
                  {description}
                </p>
              </div>

              {isSelected && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute top-2 right-2"
                >
                  <div className="h-6 w-6 rounded-full bg-[#064e3b] flex items-center justify-center">
                    <svg className="h-4 w-4 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                    </svg>
                  </div>
                </motion.div>
              )}
            </div>
          </motion.button>
        )
      })}
    </div>
  )
}
