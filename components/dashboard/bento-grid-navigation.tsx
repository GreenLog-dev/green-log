"use client"

import { motion } from "framer-motion"
import Link from "next/link"
import { 
  Dumbbell, 
  Building2, 
  Wrench, 
  Coffee, 
  Settings, 
  Map,
  TrendingUp,
  AlertCircle
} from "lucide-react"
import { NavigationTile } from "@/lib/types-enterprise"

interface BentoGridNavigationProps {
  stats?: {
    terrain?: { open: number; critical: number }
    batiments?: { open: number; critical: number }
    infrastructure?: { open: number; critical: number }
    technique?: { open: number; critical: number }
  }
}

const tiles: NavigationTile[] = [
  {
    id: "terrain",
    title: "Vue Terrain",
    description: "Gestion des parcours et espaces sportifs",
    icon: "Dumbbell",
    href: "/",
    color: "emerald",
    stats: { label: "Incidents ouverts", value: 0 }
  },
  {
    id: "batiments",
    title: "Vue Bâtiments",
    description: "Hospitalité, SPA, Restaurant, Réception",
    icon: "Coffee",
    href: "/dashboard?view=hospitality",
    color: "amber",
    stats: { label: "Incidents ouverts", value: 0 }
  },
  {
    id: "infrastructure",
    title: "Vue Infrastructure",
    description: "Parking, routes, éclairage, signalisation",
    icon: "Building2",
    href: "/dashboard?view=infrastructure",
    color: "slate",
    stats: { label: "Incidents ouverts", value: 0 }
  },
  {
    id: "technique",
    title: "Vue Technique",
    description: "Maintenance, arrosage, systèmes",
    icon: "Wrench",
    href: "/dashboard?view=technique",
    color: "blue",
    stats: { label: "Incidents ouverts", value: 0 }
  },
  {
    id: "vision-globale",
    title: "Vision Globale",
    description: "Dashboard exécutif multi-pôles",
    icon: "TrendingUp",
    href: "/dashboard",
    color: "emerald",
    stats: { label: "Total ouvert", value: 0 }
  },
  {
    id: "configuration",
    title: "Configuration",
    description: "Administration du domaine",
    icon: "Settings",
    href: "/admin/configuration",
    color: "slate"
  }
]

const iconMap: Record<string, React.ComponentType<{ className?: string }>> = {
  Dumbbell,
  Building2,
  Wrench,
  Coffee,
  Settings,
  Map,
  TrendingUp,
  AlertCircle
}

const colorClasses = {
  emerald: {
    bg: "bg-emerald-50",
    border: "border-emerald-200",
    icon: "text-emerald-600",
    hover: "hover:bg-emerald-100",
    text: "text-emerald-900"
  },
  amber: {
    bg: "bg-amber-50",
    border: "border-amber-200",
    icon: "text-amber-600",
    hover: "hover:bg-amber-100",
    text: "text-amber-900"
  },
  slate: {
    bg: "bg-slate-50",
    border: "border-slate-200",
    icon: "text-slate-600",
    hover: "hover:bg-slate-100",
    text: "text-slate-900"
  },
  blue: {
    bg: "bg-blue-50",
    border: "border-blue-200",
    icon: "text-blue-600",
    hover: "hover:bg-blue-100",
    text: "text-blue-900"
  }
}

export function BentoGridNavigation({ stats }: BentoGridNavigationProps) {
  // Mettre à jour les stats des tuiles
  const tilesWithStats = tiles.map(tile => {
    if (stats) {
      switch(tile.id) {
        case "terrain":
          tile.stats = { label: "Incidents ouverts", value: stats.terrain?.open || 0 }
          break
        case "batiments":
          tile.stats = { label: "Incidents ouverts", value: stats.batiments?.open || 0 }
          break
        case "infrastructure":
          tile.stats = { label: "Incidents ouverts", value: stats.infrastructure?.open || 0 }
          break
        case "technique":
          tile.stats = { label: "Incidents ouverts", value: stats.technique?.open || 0 }
          break
        case "vision-globale":
          const total = (stats.terrain?.open || 0) + 
                       (stats.batiments?.open || 0) + 
                       (stats.infrastructure?.open || 0) + 
                       (stats.technique?.open || 0)
          tile.stats = { label: "Total ouvert", value: total }
          break
      }
    }
    return tile
  })

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-8">
      {tilesWithStats.map((tile, index) => {
        const Icon = iconMap[tile.icon] || Settings
        const colors = colorClasses[tile.color as keyof typeof colorClasses] || colorClasses.slate

        return (
          <motion.div
            key={tile.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4, delay: index * 0.1 }}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.98 }}
          >
            <Link href={tile.href}>
              <div className={`
                relative h-full rounded-xl border-2 ${colors.border} ${colors.bg} ${colors.hover}
                p-6 shadow-sm transition-all duration-200 cursor-pointer
                group
              `}>
                {/* Icon */}
                <div className={`mb-4 p-3 rounded-lg bg-white w-fit ${colors.icon}`}>
                  <Icon className="h-6 w-6" />
                </div>

                {/* Content */}
                <h3 className={`text-xl font-semibold mb-2 ${colors.text}`}>
                  {tile.title}
                </h3>
                <p className="text-sm text-slate-600 mb-4">
                  {tile.description}
                </p>

                {/* Stats */}
                {tile.stats && (
                  <div className="flex items-center justify-between pt-4 border-t border-slate-200">
                    <span className="text-xs text-slate-500">{tile.stats.label}</span>
                    <span className={`text-lg font-bold ${colors.text}`}>
                      {tile.stats.value}
                    </span>
                  </div>
                )}

                {/* Hover effect */}
                <div className="absolute inset-0 rounded-xl bg-gradient-to-br from-white/50 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none" />
              </div>
            </Link>
          </motion.div>
        )
      })}
    </div>
  )
}
