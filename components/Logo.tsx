import { cn } from "@/lib/utils"
import { useId } from "react"

interface LogoProps {
  className?: string
  /** Masquer le texte, afficher uniquement l'icône */
  iconOnly?: boolean
}

export function Logo({ className, iconOnly = false }: LogoProps) {
  const gid = useId().replace(/:/g, "")
  const gradientId = `greenlog-gradient-${gid}`

  return (
    <div
      className={cn("flex items-center gap-2.5", className)}
      style={{ color: "inherit" }}
    >
      {/* Icône : drapeau de golf stylisé + coche / barre de graphique */}
      <svg
        viewBox="0 0 32 32"
        className="h-8 w-8 shrink-0"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        <defs>
          <linearGradient
            id={gradientId}
            x1="0%"
            y1="100%"
            x2="100%"
            y2="0%"
          >
            <stop offset="0%" stopColor="#34d399" />
            <stop offset="100%" stopColor="#22c55e" />
          </linearGradient>
        </defs>
        {/* Mât du drapeau */}
        <path
          d="M12 4v24"
          stroke={`url(#${gradientId})`}
          strokeWidth="2"
          strokeLinecap="round"
        />
        {/* Drapeau triangulaire (forme coche / barre ascendante) */}
        <path
          d="M12 8 L24 6 L24 12 L12 14 Z"
          fill={`url(#${gradientId})`}
        />
      </svg>

      {!iconOnly && (
        <span className="font-sans text-lg tracking-tight">
          <span className="font-bold text-white">Green</span>
          <span className="font-normal text-slate-100">Log</span>
        </span>
      )}
    </div>
  )
}
