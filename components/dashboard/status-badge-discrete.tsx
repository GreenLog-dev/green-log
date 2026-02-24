"use client"

import { IncidentStatus } from "@/lib/types"
import { cn } from "@/lib/utils"

interface StatusBadgeDiscreteProps {
  status: IncidentStatus
  className?: string
}

export function StatusBadgeDiscrete({ status, className }: StatusBadgeDiscreteProps) {
  const config: Record<string, { dot: string; label: string }> = {
    OPEN: {
      dot: "bg-slate-400",
      label: "Ouvert",
    },
    IN_PROGRESS: {
      dot: "bg-blue-500",
      label: "En cours",
    },
    WAITING_PARTS: {
      dot: "bg-amber-500",
      label: "En attente",
    },
    RESOLVED: {
      dot: "bg-emerald-500",
      label: "Résolu",
    },
  }

  const { dot, label } = config[String(status)] || config.OPEN

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className={cn("h-2 w-2 rounded-full", dot)} />
      <span className="text-sm text-[#111827] font-medium">{label}</span>
    </div>
  )
}
