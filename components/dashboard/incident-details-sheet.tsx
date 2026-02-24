"use client"

import { useState } from "react"
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Droplets, Scissors, Flag, AlertCircle, CheckCircle2, Clock } from "lucide-react"
import Image from "next/image"
import { formatTimeAgo, translatePriority, translateStatus } from "@/lib/utils"
import { IncidentCategory, Priority, Incident } from "@/lib/types"
import { getDisplayLocation } from "@/lib/incident-utils"
import { cn } from "@/lib/utils"
import { PoleBadge } from "./pole-badge"
import { PhotoModal } from "./photo-modal"

interface IncidentDetailsSheetProps {
  incident: Incident | null
  open: boolean
  onOpenChange: (open: boolean) => void
  onResolve?: (id: string) => void
}

const categoryIcons = {
  Arrosage: Droplets,
  Tonte: Scissors,
  Bunker: Flag,
  Signaletique: AlertCircle,
  Autre: AlertCircle,
}

const priorityColors = {
  Low: "bg-gray-100 text-gray-700 border-gray-200",
  Medium: "bg-blue-50 text-blue-700 border-blue-200",
  High: "bg-cherry/10 text-cherry border-cherry/20",
  Critical: "bg-cherry text-white border-cherry",
}

export function IncidentDetailsSheet({
  incident,
  open,
  onOpenChange,
  onResolve,
}: IncidentDetailsSheetProps) {
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false)

  if (!incident) return null
  const displayLocation = getDisplayLocation(incident, {})
  const badgeLabel = incident.hole_number
    ? `T${incident.hole_number.toString().padStart(2, "0")}`
    : displayLocation.slice(0, 3).toUpperCase().replace(/\s/g, "") || "LOC"
  const categoryKey = incident.category || "Autre"

  const Icon = categoryIcons[categoryKey as keyof typeof categoryIcons] || AlertCircle

  return (
    <>
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent className="w-full sm:max-w-lg overflow-y-auto">
        <SheetHeader>
          <div className="flex items-center gap-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#064e3b] text-lg font-serif font-bold text-white">
              {badgeLabel}
            </div>
            <div>
              <SheetTitle className="text-left text-[#0F172A]">Incident - {displayLocation}</SheetTitle>
              <SheetDescription className="text-left flex items-center gap-2 mt-1 text-[#475569]">
                <Icon className="h-4 w-4" />
                {incident.category}
              </SheetDescription>
            </div>
          </div>
        </SheetHeader>

        <div className="mt-6 space-y-6">
          {/* Photo */}
          {incident.photo_url && (
            <div
              className="relative aspect-video w-full overflow-hidden rounded-xl cursor-zoom-in"
              onClick={() => setIsPhotoModalOpen(true)}
            >
              <Image
                src={incident.photo_url}
                alt={`Incident ${displayLocation}`}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 512px"
                priority
                quality={90}
              />
            </div>
          )}

          {/* Badges */}
          <div className="flex flex-wrap gap-2">
            <Badge
              className={cn("border", priorityColors[incident.priority])}
            >
              {translatePriority(incident.priority)}
            </Badge>
            <Badge variant="outline" className="border-slate-200">
              {translateStatus(incident.status)}
            </Badge>
            <PoleBadge pole={incident.pole} />
            {incident.reported_by && (
              <Badge variant="outline" className="border-slate-200">
                Signalé par {incident.reported_by}
              </Badge>
            )}
          </div>

          {/* Description */}
          {incident.description && (
            <div>
              <h4 className="mb-2 text-sm font-semibold text-[#1E293B]">Description</h4>
              <p className="text-sm text-slate-600">{incident.description}</p>
            </div>
          )}

          {/* Détails temporels / chronologie */}
          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50 p-4">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Chronologie de l&apos;incident
            </p>

            {/* Création */}
            <div className="flex items-start gap-3">
              <div className="mt-1 h-2 w-2 rounded-full bg-emerald-500" />
              <div className="text-sm text-slate-700">
                <p className="font-medium">Signalement créé</p>
                <p className="text-xs text-slate-500">
                  {new Date(incident.created_at).toLocaleString("fr-FR", {
                    dateStyle: "full",
                    timeStyle: "short",
                  })}
                  {" · "}
                  {formatTimeAgo(new Date(incident.created_at))}
                </p>
              </div>
            </div>

            {/* Résolu */}
            {incident.resolved_at && (
              <div className="flex items-start gap-3">
                <div className="mt-1 h-2 w-2 rounded-full bg-emerald-600" />
                <div className="text-sm text-slate-700">
                  <p className="font-medium">Marqué comme résolu</p>
                  <p className="text-xs text-slate-500">
                    {new Date(incident.resolved_at).toLocaleString("fr-FR", {
                      dateStyle: "full",
                      timeStyle: "short",
                    })}
                  </p>
                </div>
              </div>
            )}

            {/* Archivé (si consulté depuis l'historique et status = ARCHIVED) */}
            {incident.status?.toUpperCase() === "ARCHIVED" && (
              <div className="flex items-start gap-3">
                <div className="mt-1 h-2 w-2 rounded-full bg-slate-400" />
                <div className="text-sm text-slate-700">
                  <p className="font-medium">Archivé</p>
                  <p className="text-xs text-slate-500">
                    Statut actuel : archivé (visible uniquement dans l&apos;historique)
                  </p>
                </div>
              </div>
            )}
          </div>

          {/* Action */}
          {incident.status?.toUpperCase() !== "RESOLVED" && onResolve && (
            <Button
              onClick={() => onResolve(incident.id)}
              className="w-full bg-gradient-to-r from-emerald-900 to-emerald-800 text-white hover:from-emerald-800 hover:to-emerald-700 border border-emerald-900/20 shadow-md"
              size="lg"
            >
              <CheckCircle2 className="mr-2 h-5 w-5" />
              Marquer comme résolu
            </Button>
          )}
        </div>
        </SheetContent>
      </Sheet>

      {/* Modale photo full-screen */}
      {incident && incident.photo_url && (
        <PhotoModal
          isOpen={isPhotoModalOpen}
          onClose={() => setIsPhotoModalOpen(false)}
          imageUrl={incident.photo_url || ""}
          alt={`Incident ${displayLocation}`}
        />
      )}
    </>
  )
}


