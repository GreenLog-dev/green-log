"use client"

import * as React from "react"
import { cn } from "@/lib/utils"

interface SegmentControlProps {
  options: Array<{ value: string; label: string }>
  value: string
  onValueChange: (value: string) => void
  className?: string
}

export function SegmentControl({
  options,
  value,
  onValueChange,
  className,
}: SegmentControlProps) {
  return (
    <div
      className={cn(
        "inline-flex rounded-2xl border border-white/20 bg-slate-50/80 p-1 shadow-sm backdrop-blur-md",
        className
      )}
      role="tablist"
    >
      {options.map((option) => {
        const isSelected = value === option.value
        return (
          <button
            key={option.value}
            role="tab"
            aria-selected={isSelected}
            onClick={() => onValueChange(option.value)}
            className={cn(
              "relative rounded-2xl px-4 py-1.5 text-sm font-semibold tracking-tight transition-all duration-300 ease-out hover:scale-[1.02]",
              "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--brand-color)] focus-visible:ring-offset-2",
              isSelected
                ? "bg-[var(--brand-color)] text-white shadow-sm"
                : "text-slate-600 hover:bg-white/45 hover:text-slate-900"
            )}
          >
            {option.label}
          </button>
        )
      })}
    </div>
  )
}

