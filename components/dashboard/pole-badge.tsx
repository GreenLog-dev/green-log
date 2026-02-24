"use client"

import { cn } from "@/lib/utils"

type PoleBadgeProps = {
  pole?: string | null
  className?: string
}

const palette: Record<string, string> = {
  SPORTIF: "bg-emerald-50 text-emerald-700 border-emerald-200",
  HOSPITALITY: "bg-amber-50 text-amber-700 border-amber-200",
  TECHNIQUE: "bg-sky-50 text-sky-700 border-sky-200",
  INFRASTRUCTURE: "bg-slate-100 text-slate-700 border-slate-200",
}

const hashHue = (value: string) => {
  let hash = 0
  for (let i = 0; i < value.length; i++) {
    hash = (hash << 5) - hash + value.charCodeAt(i)
    hash |= 0
  }
  return Math.abs(hash) % 360
}

export function PoleBadge({ pole, className }: PoleBadgeProps) {
  if (!pole) return null
  const key = pole.toUpperCase()
  const preset = palette[key]

  const hue = hashHue(pole)
  const fallbackBg = `hsl(${hue} 70% 93%)`
  const fallbackBorder = `hsl(${hue} 60% 80%)`
  const fallbackText = `hsl(${hue} 50% 30%)`

  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-semibold",
        preset,
        className
      )}
      style={!preset ? { backgroundColor: fallbackBg, color: fallbackText, borderColor: fallbackBorder } : undefined}
    >
      {pole}
    </span>
  )
}
