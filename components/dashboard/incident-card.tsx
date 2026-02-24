"use client"

import { Card, CardContent } from "@/components/ui/card"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { CheckCircle2, Droplets, Scissors, Flag, AlertCircle, Camera } from "lucide-react"
import Image from "next/image"
import { formatTimeAgo, translatePriority } from "@/lib/utils"
import { IncidentCategory, Priority, IncidentStatus } from "@/lib/types"
import { useState } from "react"
import { cn } from "@/lib/utils"
import { PhotoModal } from "./photo-modal"

interface IncidentCardProps {
  id: string
  holeNumber: number
  category: IncidentCategory
  description?: string | null
  photoUrl?: string | null
  priority: Priority
  status: IncidentStatus
  createdAt: Date
  onResolve: (id: string) => void
}

// Fallback générique pour toute catégorie (données dynamiques depuis la BDD)
const categoryIcons: Record<string, typeof AlertCircle> = {
  Arrosage: Droplets,
  Tonte: Scissors,
  Bunker: Flag,
  Signaletique: AlertCircle,
  Autre: AlertCircle,
}

const priorityVariants: Record<Priority, "default" | "secondary" | "destructive"> = {
  Low: "default",
  Medium: "secondary",
  High: "destructive",
  Critical: "destructive",
}

const priorityPill = (p: Priority) => {
  if (p === "Critical") return "bg-red-500/10 text-red-800 ring-1 ring-red-500/15"
  if (p === "High") return "bg-orange-500/10 text-orange-800 ring-1 ring-orange-500/15"
  if (p === "Medium") return "bg-amber-500/10 text-amber-800 ring-1 ring-amber-500/15"
  return "bg-slate-900/5 text-slate-700 ring-1 ring-slate-500/10"
}

export function IncidentCard({
  id,
  holeNumber,
  category,
  description,
  photoUrl,
  priority,
  status,
  createdAt,
  onResolve,
}: IncidentCardProps) {
  const [isImageOpen, setIsImageOpen] = useState(false)
  const [imageLoading, setImageLoading] = useState(true)
  const Icon = categoryIcons[category] || AlertCircle

  if (String(status).toUpperCase() === "RESOLVED") return null

  return (
    <>
      <Card className="group relative overflow-hidden hover:scale-[1.01]">
        <CardContent className="p-0">
          <div className="flex">
            {/* Photo Section */}
            {photoUrl && (
              <div
                className="relative h-32 w-32 flex-shrink-0 cursor-pointer overflow-hidden bg-slate-100/60 transition-all duration-300 hover:opacity-95"
                onClick={() => setIsImageOpen(true)}
              >
                {imageLoading && (
                  <div className="absolute inset-0 flex items-center justify-center bg-slate-100/60">
                    <Camera className="h-6 w-6 animate-pulse text-slate-400" />
                  </div>
                )}
                <Image
                  src={photoUrl}
                  alt={`Incident trou ${holeNumber}`}
                  fill
                  className={cn(
                    "object-cover transition-opacity duration-300",
                    imageLoading ? "opacity-0" : "opacity-100"
                  )}
                  onLoad={() => setImageLoading(false)}
                  sizes="128px"
                />
              </div>
            )}

            {/* Content Section */}
            <div className="flex flex-1 flex-col p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[var(--brand-color)]/10 text-lg font-extrabold tracking-tight text-[var(--brand-color)] ring-1 ring-white/20">
                    {holeNumber}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <Icon className="h-4 w-4 text-slate-500" />
                      <Badge variant="outline" className="text-xs">
                        {category}
                      </Badge>
                      <Badge className={cn("text-xs", priorityPill(priority))}>
                        {translatePriority(priority)}
                      </Badge>
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">
                      {formatTimeAgo(createdAt)}
                    </p>
                  </div>
                </div>
              </div>

              {description && (
                <p className="mt-2 text-sm text-foreground line-clamp-2">
                  {description}
                </p>
              )}

              <div className="mt-3 flex justify-end">
                <Button
                  size="sm"
                  onClick={() => onResolve(id)}
                  className="bg-[var(--brand-color)] text-white hover:bg-[var(--brand-color)]/92"
                >
                  <CheckCircle2 className="mr-2 h-4 w-4" />
                  Marquer comme résolu
                </Button>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Modale photo full-screen */}
      {photoUrl && (
        <PhotoModal
          isOpen={isImageOpen}
          onClose={() => setIsImageOpen(false)}
          imageUrl={photoUrl}
          alt={`Incident trou ${holeNumber}`}
        />
      )}
    </>
  )
}

