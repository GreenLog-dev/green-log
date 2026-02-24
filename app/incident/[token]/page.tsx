"use client"

import { useEffect, useState, useRef } from "react"
import { useParams } from "next/navigation"
import Image from "next/image"
import { format } from "date-fns"
import { fr } from "date-fns/locale"
import { 
  Loader2, 
  AlertCircle, 
  MapPin, 
  Calendar, 
  User, 
  MessageSquare,
  Camera,
  CheckCircle2,
  Clock,
  Archive,
  UserPlus,
  Send
} from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { cn } from "@/lib/utils"

type StatusKey = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ARCHIVED"

interface Incident {
  id: string
  ticket_code: string | null
  description: string | null
  category: string | null
  priority: string
  status: string
  photo_url: string | null
  pole: string | null
  location: string | null
  reported_by: string | null
  internal_note: string | null
  created_at: string
  resolved_at: string | null
}

interface MagicLinkData {
  incident: Incident
  staff: { id: string; first_name: string; last_name: string } | null
  golfName: string
  locationName: string | null
  isAlreadyAssigned?: boolean
}

const statusOptions: { key: StatusKey; label: string; icon: React.ReactNode; color: string }[] = [
  { key: "OPEN", label: "Ouvert", icon: <AlertCircle className="h-4 w-4" />, color: "bg-slate-100 text-slate-800 border-slate-300" },
  { key: "IN_PROGRESS", label: "En cours", icon: <Clock className="h-4 w-4" />, color: "bg-amber-100 text-amber-900 border-amber-400" },
  { key: "RESOLVED", label: "Traité", icon: <CheckCircle2 className="h-4 w-4" />, color: "bg-emerald-100 text-emerald-900 border-emerald-400" },
]

const priorityColors: Record<string, string> = {
  Low: "bg-slate-100 text-slate-700",
  Medium: "bg-amber-100 text-amber-800",
  High: "bg-orange-100 text-orange-800",
  Critical: "bg-red-100 text-red-800",
}

export default function MagicLinkIncidentPage() {
  const params = useParams()
  const token = params?.token as string

  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [data, setData] = useState<MagicLinkData | null>(null)
  const [isUpdating, setIsUpdating] = useState(false)
  const [isAssigning, setIsAssigning] = useState(false)
  const [isSavingNote, setIsSavingNote] = useState(false)
  const [note, setNote] = useState("")
  const [assignSuccess, setAssignSuccess] = useState(false)
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!token) return

    const fetchData = async () => {
      try {
        const res = await fetch(`/api/magic-link/${token}`)
        if (!res.ok) {
          if (res.status === 404) {
            setError("Lien invalide ou expiré")
          } else {
            setError("Erreur lors du chargement")
          }
          return
        }
        const json = await res.json()
        setData(json)
        setNote(json.incident.internal_note || "")
        if (json.isAlreadyAssigned) {
          setAssignSuccess(true)
        }
      } catch {
        setError("Erreur de connexion")
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [token])

  const updateStatus = async (newStatus: StatusKey) => {
    if (!data || data.incident.status === newStatus) return
    setIsUpdating(true)
    try {
      const res = await fetch(`/api/magic-link/${token}/status`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus, staffId: data.staff?.id }),
      })
      if (res.ok) {
        setData((prev) => prev ? { ...prev, incident: { ...prev.incident, status: newStatus } } : null)
      }
    } finally {
      setIsUpdating(false)
    }
  }

  const assignToSelf = async () => {
    if (!data?.staff) return
    setIsAssigning(true)
    try {
      const res = await fetch(`/api/magic-link/${token}/assign`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ staffId: data.staff.id }),
      })
      if (res.ok) {
        setAssignSuccess(true)
        // Passer en "En cours" automatiquement
        if (data.incident.status === "OPEN") {
          await updateStatus("IN_PROGRESS")
        }
      }
    } finally {
      setIsAssigning(false)
    }
  }

  const saveNote = async () => {
    if (!data) return
    setIsSavingNote(true)
    try {
      await fetch(`/api/magic-link/${token}/note`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ note }),
      })
    } finally {
      setIsSavingNote(false)
    }
  }

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !data) return

    setIsUploadingPhoto(true)
    try {
      const formData = new FormData()
      formData.append("image", file)

      const res = await fetch(`/api/incidents/${data.incident.id}/upload-photo`, {
        method: "POST",
        body: formData,
      })

      if (res.ok) {
        const { photo_url } = await res.json()
        setData((prev) => prev ? { ...prev, incident: { ...prev.incident, photo_url } } : null)
      }
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center">
        <div className="text-center">
          <Loader2 className="h-8 w-8 animate-spin text-emerald-600 mx-auto mb-4" />
          <p className="text-slate-600">Chargement...</p>
        </div>
      </div>
    )
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <div className="bg-white rounded-2xl shadow-lg p-8 max-w-md w-full text-center">
          <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
          <h1 className="text-xl font-bold text-slate-900 mb-2">Lien expiré ou invalide</h1>
          <p className="text-slate-600 mb-6">
            {error || "Ce lien n'existe pas, a expiré ou a été révoqué. Veuillez contacter votre responsable pour recevoir un nouveau lien."}
          </p>
          <a
            href="/login"
            className="inline-flex items-center justify-center rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Accéder à GreenLog
          </a>
        </div>
      </div>
    )
  }

  const { incident, staff, golfName, locationName } = data
  const currentStatus = (incident.status || "OPEN").toUpperCase() as StatusKey

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-10">
        <div className="max-w-2xl mx-auto px-4 py-4">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-lg font-bold text-slate-900">
                {incident.ticket_code || `#${incident.id.slice(0, 8)}`}
              </h1>
              <p className="text-sm text-slate-500">{golfName}</p>
            </div>
            <span className={cn("px-3 py-1 rounded-full text-sm font-semibold", priorityColors[incident.priority] || priorityColors.Medium)}>
              {incident.priority}
            </span>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-4 py-6 space-y-6">
        {/* Photo */}
        {incident.photo_url ? (
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-100">
            <Image
              src={incident.photo_url}
              alt="Photo de l'incident"
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 672px"
            />
          </div>
        ) : (
          <div className="relative aspect-video w-full overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50 flex items-center justify-center">
            <div className="text-center">
              <Camera className="h-10 w-10 text-slate-400 mx-auto mb-2" />
              <p className="text-sm text-slate-500 mb-3">Aucune photo</p>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
              <Button
                variant="outline"
                size="sm"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploadingPhoto}
              >
                {isUploadingPhoto ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Camera className="h-4 w-4 mr-2" />}
                Ajouter une photo
              </Button>
            </div>
          </div>
        )}

        {/* Infos */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5 space-y-4">
          <div className="flex items-start gap-3">
            <MapPin className="h-5 w-5 text-slate-400 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-slate-900">{locationName || incident.location || "Lieu non précisé"}</p>
              {incident.pole && (
                <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700">
                  {incident.pole}
                </span>
              )}
            </div>
          </div>

          <div className="flex items-start gap-3">
            <MessageSquare className="h-5 w-5 text-slate-400 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-slate-500 mb-1">Catégorie</p>
              <p className="text-slate-900">{incident.category || "Non catégorisé"}</p>
            </div>
          </div>

          <div className="flex items-start gap-3">
            <Calendar className="h-5 w-5 text-slate-400 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-slate-500 mb-1">Signalé le</p>
              <p className="text-slate-900">
                {format(new Date(incident.created_at), "d MMMM yyyy 'à' HH:mm", { locale: fr })}
              </p>
            </div>
          </div>

          {incident.reported_by && (
            <div className="flex items-start gap-3">
              <User className="h-5 w-5 text-slate-400 mt-0.5" />
              <div>
                <p className="text-sm font-medium text-slate-500 mb-1">Expéditeur</p>
                <p className="text-slate-900">{incident.reported_by}</p>
              </div>
            </div>
          )}
        </div>

        {/* Description */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Description</h2>
          <p className="text-slate-700 whitespace-pre-wrap">
            {incident.description || "Aucune description fournie."}
          </p>
        </div>

        {/* Actions rapides */}
        {staff && !assignSuccess && (
          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-emerald-900">Prendre en charge</p>
                <p className="text-sm text-emerald-700">
                  {staff.first_name}, assignez-vous cet incident
                </p>
              </div>
              <Button
                onClick={assignToSelf}
                disabled={isAssigning}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {isAssigning ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <UserPlus className="h-4 w-4 mr-2" />}
                M'assigner
              </Button>
            </div>
          </div>
        )}

        {assignSuccess && (
          <div className="bg-emerald-50 rounded-2xl border border-emerald-200 p-5 text-center">
            <CheckCircle2 className="h-8 w-8 text-emerald-600 mx-auto mb-2" />
            <p className="font-semibold text-emerald-900">Vous êtes assigné à cet incident</p>
          </div>
        )}

        {/* Statut */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-4">Changer le statut</h2>
          <div className="grid grid-cols-3 gap-2">
            {statusOptions.map((opt) => {
              const isActive = opt.key === currentStatus
              return (
                <button
                  key={opt.key}
                  onClick={() => updateStatus(opt.key)}
                  disabled={isUpdating}
                  className={cn(
                    "flex flex-col items-center gap-2 p-4 rounded-xl border-2 transition-all",
                    isActive
                      ? cn(opt.color, "border-current ring-2 ring-offset-2")
                      : "bg-slate-50 text-slate-500 border-slate-200 hover:bg-slate-100",
                    isUpdating && "opacity-50 cursor-not-allowed"
                  )}
                >
                  {opt.icon}
                  <span className="text-sm font-medium">{opt.label}</span>
                </button>
              )
            })}
          </div>

          {/* Archiver */}
          <div className="mt-4 pt-4 border-t border-slate-200">
            <Button
              variant="ghost"
              className="w-full text-slate-600 hover:text-slate-900"
              onClick={() => updateStatus("ARCHIVED" as StatusKey)}
              disabled={isUpdating || currentStatus === "ARCHIVED"}
            >
              <Archive className="h-4 w-4 mr-2" />
              Archiver l'incident
            </Button>
          </div>
        </div>

        {/* Note interne */}
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-900 mb-3">Note interne</h2>
          <Textarea
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder="Ajouter une note pour l'équipe..."
            className="min-h-[100px] mb-3"
          />
          <Button
            onClick={saveNote}
            disabled={isSavingNote}
            className="w-full bg-slate-900 hover:bg-slate-800 text-white"
          >
            {isSavingNote ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : <Send className="h-4 w-4 mr-2" />}
            Enregistrer la note
          </Button>
        </div>
      </main>

      {/* Footer */}
      <footer className="bg-white border-t border-slate-200 py-4 mt-8">
        <p className="text-center text-xs text-slate-500">
          GreenLog • Gestion des incidents
        </p>
      </footer>
    </div>
  )
}
