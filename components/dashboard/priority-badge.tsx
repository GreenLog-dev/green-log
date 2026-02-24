"use client"

import { Priority } from "@/lib/types"
import { cn } from "@/lib/utils"

interface PriorityBadgeProps {
  priority: Priority
  className?: string
}

export function PriorityBadge({ priority, className }: PriorityBadgeProps) {
  const config = {
    Critical: {
      dot: "bg-red-500",
      label: "Critique",
    },
    High: {
      dot: "bg-orange-500",
      label: "Haute",
    },
    Medium: {
      dot: "bg-amber-500",
      label: "Moyenne",
    },
    Low: {
      dot: "bg-slate-400",
      label: "Basse",
    },
  }

  const { dot, label } = config[priority]

  return (
    <div className={cn("flex items-center gap-2", className)}>
      <div className={cn("h-2 w-2 rounded-full", dot)} />
      <span className="text-sm text-[#111827] font-medium">{label}</span>
    </div>
  )
}

