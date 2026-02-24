"use client"

import { useState, useEffect, useRef } from "react"
import { motion, AnimatePresence } from "framer-motion"
import Image from "next/image"
import { X, MessageCircle, Calendar, MapPin, Loader2, Upload, Image as ImageIcon, ShieldCheck, Users, Sparkles, Archive, Lock, CheckCircle2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Incident } from "@/lib/types"
import { format } from "date-fns"
import { fr } from "date-fns/locale"
import { PhotoModal } from "./photo-modal"
import { PoleBadge } from "./pole-badge"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { cn } from "@/lib/utils"
import { getDisplayLocation } from "@/lib/incident-utils"
import { useToast } from "@/components/ui/use-toast"
import { translatePriority } from "@/lib/utils"
import { Priority } from "@/lib/types"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"

interface IncidentDrawerProps {
  incident: Incident | null
  isOpen: boolean
  onClose: () => void
  onSaveNote: (incidentId: string, note: string) => void
  onPhotoUploaded?: () => void
  onStatusChange?: () => void
  /** Masquer le bouton Archiver (ex: page Historique où les incidents sont déjà résolus/archivés) */
  hideArchiveButton?: boolean
}

type StatusKey = "OPEN" | "IN_PROGRESS" | "RESOLVED" | "ARCHIVED"
type StatusSelectValue = StatusKey | "ARCHIVE"

// Couleurs distinctes par statut
const statusStyles: Record<StatusKey, { badge: string; button: string; dot: string }> = {
  OPEN: {
    badge: "bg-slate-100 text-slate-700",
    button: "bg-slate-100 text-slate-700 shadow-sm",
    dot: "bg-slate-500",
  },
  IN_PROGRESS: {
    badge: "bg-amber-100 text-amber-700",
    button: "bg-amber-100 text-amber-700 shadow-sm",
    dot: "bg-amber-500",
  },
  RESOLVED: {
    badge: "bg-emerald-100 text-emerald-700",
    button: "bg-emerald-100 text-emerald-700 shadow-sm",
    dot: "bg-emerald-500",
  },
  ARCHIVED: {
    badge: "bg-slate-100 text-slate-500",
    button: "bg-slate-100 text-slate-500 shadow-sm",
    dot: "bg-slate-400",
  },
}

interface StaffLight {
  id: string
  first_name: string
  last_name: string
  pole: string | null
  role: string | null
  role_type: string | null
}

export function IncidentDrawer({
  incident,
  isOpen,
  onClose,
  onSaveNote,
  onPhotoUploaded,
  onStatusChange,
  hideArchiveButton = false,
}: IncidentDrawerProps) {
  const { toast } = useToast()
  const [liveIncident, setLiveIncident] = useState<Incident | null>(null)
  const [isArchiveDialogOpen, setIsArchiveDialogOpen] = useState(false)
  const [note, setNote] = useState("")
  const [isSaving, setIsSaving] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false)
  const [isUpdatingPriority, setIsUpdatingPriority] = useState(false)
  const [isArchiving, setIsArchiving] = useState(false)
  const [staffList, setStaffList] = useState<StaffLight[]>([])
  const [loadingStaff, setLoadingStaff] = useState(false)
  const [assignOpen, setAssignOpen] = useState(false)
  const [selectedStaffIds, setSelectedStaffIds] = useState<Set<string>>(new Set())
  const [assignedStaffList, setAssignedStaffList] = useState<StaffLight[]>([]) // Liste des staff assignés pour affichage
  const [courseName, setCourseName] = useState<string | null>(null)
  const [isPhotoModalOpen, setIsPhotoModalOpen] = useState(false)
  const [isUploadingPhoto, setIsUploadingPhoto] = useState(false)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [locationName, setLocationName] = useState<string | null>(null)
  const [lastSavedAt, setLastSavedAt] = useState<Date | null>(null)
  const [assignFeedback, setAssignFeedback] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastSavedNoteRef = useRef<string>("")
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null)

  const effectiveIncident = liveIncident ?? incident

  // Toujours afficher l'incident le plus récent dans le drawer
  useEffect(() => {
    setLiveIncident(incident)
  }, [incident?.id])

  // Realtime: synchroniser l'incident en live tant que le drawer est ouvert
  useEffect(() => {
    if (!isOpen || !incident?.id) return

    const supabase = createClient()
    const channel = supabase
      .channel(`incident-${incident.id}`)
      .on(
        "postgres_changes",
        { event: "*", schema: "public", table: "incidents", filter: `id=eq.${incident.id}` },
        (payload: any) => {
          if (payload?.new) {
            setLiveIncident((prev) => ({ ...(prev ?? incident), ...(payload.new as Incident) }))
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [isOpen, incident?.id])

  // Mettre à jour la note et charger les assignés depuis incident_assignees
  useEffect(() => {
    if (incident) {
      const incidentNote = incident.internal_note || ""
      setNote(incidentNote)
      lastSavedNoteRef.current = incidentNote
      // Réinitialiser la prévisualisation si l'incident change
      setImagePreview(null)
      setAssignOpen(false)
      
      // Charger les assignés depuis incident_assignees
      const loadAssignees = async () => {
        try {
          const supabase = createClient()
            // Récupérer les IDs des assignés ET leurs informations staff
          const { data: assigneesData } = await supabase
            .from("incident_assignees")
            .select(`
              staff_id,
              staff:staff_id (
                id,
                first_name,
                last_name,
                role,
                role_type,
                pole
              )
            `)
            .eq("incident_id", incident.id)
          
          if (assigneesData && assigneesData.length > 0) {
            const staffIds = assigneesData.map(a => a.staff_id)
            setSelectedStaffIds(new Set(staffIds))
            
            // Enrichir la liste des assignés avec leurs données complètes
            const assignedStaff: StaffLight[] = assigneesData
              .filter((a: any) => a.staff)
              .map((a: any) => ({
                id: a.staff.id,
                first_name: a.staff.first_name,
                last_name: a.staff.last_name,
                role: a.staff.role,
                role_type: a.staff.role_type,
                pole: a.staff.pole || null,
              }))
            setAssignedStaffList(assignedStaff)
          } else {
            setSelectedStaffIds(new Set())
            setAssignedStaffList([])
            // Fallback sur assigned_to legacy
            if (incident.assigned_to) {
              setSelectedStaffIds(new Set([incident.assigned_to]))
              // Charger les données du staff legacy
              const { data: staffData } = await supabase
                .from("staff")
                .select("id, first_name, last_name, role, role_type, pole")
                .eq("id", incident.assigned_to)
                .maybeSingle()
              if (staffData) {
                setAssignedStaffList([{
                  id: staffData.id,
                  first_name: staffData.first_name,
                  last_name: staffData.last_name,
                  role: staffData.role,
                  role_type: staffData.role_type,
                  pole: staffData.pole || null,
                }])
              }
            }
          }
        } catch (error) {
          clientLogger.error("incident-drawer loadAssignees", error)
          setSelectedStaffIds(new Set())
          setAssignedStaffList([])
        }
      }
      
      loadAssignees()
    }
  }, [incident?.id, incident?.internal_note])

  // Charger le nom de la location si location_id existe
  useEffect(() => {
    const fetchLocationName = async () => {
      if (!incident?.location_id) {
        setLocationName(null)
        return
      }

      try {
        const supabase = createClient()
        const { data } = await supabase
          .from("locations")
          .select("name")
          .eq("id", incident.location_id)
          .maybeSingle()

        if (data?.name) {
          setLocationName(data.name)
        } else {
          setLocationName(null)
        }
      } catch (error) {
        clientLogger.error("incident-drawer fetchLocation", error)
        setLocationName(null)
      }
    }

    fetchLocationName()
  }, [incident?.location_id])

  // Charger le nom du parcours si course_id existe (pour les incidents terrain)
  useEffect(() => {
    const fetchCourseName = async () => {
      const courseId = effectiveIncident?.course_id
      if (!courseId) {
        setCourseName(null)
        return
      }

      try {
        const supabase = createClient()
        const { data } = await supabase
          .from("courses")
          .select("name")
          .eq("id", courseId)
          .maybeSingle()
        setCourseName(data?.name ?? null)
      } catch (error) {
        clientLogger.error("incident-drawer fetchCourseName", error)
        setCourseName(null)
      }
    }

    fetchCourseName()
  }, [effectiveIncident?.course_id])

  // Charger la liste du staff du pôle pour l'assignation
  useEffect(() => {
    const loadStaff = async () => {
      if (!incident?.pole) return
      setLoadingStaff(true)
      try {
        const supabase = createClient()
        const { data } = await supabase
          .from("staff")
          .select("id, first_name, last_name, pole, role, role_type")
          .eq("club_id", incident.club_id)
          .eq("is_active", true)
          .in("pole", [incident.pole, "ALL"])
          .order("last_name")
        setStaffList(data || [])
      } finally {
        setLoadingStaff(false)
      }
    }
    if (isOpen) loadStaff()
  }, [incident?.pole, incident?.club_id, isOpen])

  // Gérer la sélection d'image
  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  // Upload de l'image
  const handleImageUpload = async () => {
    if (!effectiveIncident || !fileInputRef.current?.files?.[0]) return

    const file = fileInputRef.current.files[0]
    setIsUploadingPhoto(true)

    try {
      // Types réellement supportés côté storage
      const allowed = ["image/jpeg", "image/png", "image/webp"]
      if (file.type && !allowed.includes(file.type)) {
        throw new Error("Format non supporté. Utilisez JPEG, PNG ou WEBP.")
      }
      if (file.size > 5 * 1024 * 1024) {
        throw new Error("Fichier trop lourd (max 5MB).")
      }

      const formData = new FormData()
      formData.append("image", file)

      const response = await fetch(`/api/incidents/${effectiveIncident.id}/upload-photo`, {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || "Erreur lors de l'upload")
      }

      const data = await response.json()
      const newUrl = data?.photo_url as string | undefined
      if (newUrl) {
        setLiveIncident((prev) => (prev ? { ...prev, photo_url: newUrl } : prev))
      }
      
      // Réinitialiser le preview et l'input
      setImagePreview(null)
      if (fileInputRef.current) {
        fileInputRef.current.value = ""
      }

      // Notifier le parent pour rafraîchir les données
      onPhotoUploaded?.()

      toast({
        title: "Photo ajoutée",
        description: "La photo a été enregistrée sur l'incident.",
      })
    } catch (error) {
      clientLogger.error("incident-drawer uploadImage", error)
      toast({
        title: "Upload impossible",
        description: error instanceof Error ? error.message : "Erreur lors de l'upload de l'image",
        variant: "destructive",
      })
    } finally {
      setIsUploadingPhoto(false)
    }
  }

  // Sauvegarde automatique avec debounce (uniquement si la note a changé)
  useEffect(() => {
    // Nettoyer le timeout précédent
    if (saveTimeoutRef.current) {
      clearTimeout(saveTimeoutRef.current)
    }

    // Ne sauvegarder que si la note est différente de celle déjà sauvegardée
    if (
      incident &&
      note !== lastSavedNoteRef.current &&
      note !== (incident.internal_note || "")
    ) {
      setIsSaving(true)
      
      saveTimeoutRef.current = setTimeout(async () => {
        if (!isSubmitting) {
          setIsSubmitting(true)
          try {
            await onSaveNote(incident.id, note)
            lastSavedNoteRef.current = note
            setLastSavedAt(new Date())
          } finally {
            setIsSubmitting(false)
            setIsSaving(false)
          }
        }
      }, 1000)
    }

    return () => {
      if (saveTimeoutRef.current) {
        clearTimeout(saveTimeoutRef.current)
      }
    }
  }, [note, incident, onSaveNote, isSubmitting])

  if (!effectiveIncident) return null

  const currentStatus = (effectiveIncident?.status || "OPEN").toUpperCase() as StatusKey
  const updatePriority = async (next: Priority) => {
    if (!effectiveIncident) return
    if (effectiveIncident.priority === next) return

    const previous = effectiveIncident
    setLiveIncident({ ...effectiveIncident, priority: next })
    setIsUpdatingPriority(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("incidents")
        .update({ priority: next })
        .eq("id", effectiveIncident.id)
      if (error) throw error
      onStatusChange?.()
      toast({
        title: "Priorité mise à jour",
        description: `Priorité: ${translatePriority(next)}`,
      })
    } catch (error) {
      clientLogger.error("incident-drawer updatePriority", error)
      setLiveIncident(previous)
      toast({
        title: "Impossible de modifier la priorité",
        description: error instanceof Error ? error.message : "Une erreur est survenue",
        variant: "destructive",
      })
    } finally {
      setIsUpdatingPriority(false)
    }
  }

  const priorityOrder: Priority[] = ["Low", "Medium", "High", "Critical"]

  const priorityDot = (p: Priority) => {
    if (p === "Critical") return "bg-red-500"
    if (p === "High") return "bg-orange-400"
    if (p === "Medium") return "bg-amber-400"
    return "bg-slate-400"
  }

  const priorityGlow = (p: Priority) => {
    if (p === "Critical") return "rgba(239,68,68,0.10)"
    if (p === "High") return "rgba(249,115,22,0.10)"
    if (p === "Medium") return "rgba(245,158,11,0.10)"
    return "rgba(100,116,139,0.08)"
  }

  const updateStatus = async (next: StatusKey) => {
    if (!effectiveIncident || currentStatus === next) return

    const previous = effectiveIncident
    // Optimistic UI: animation immédiate
    const nowIso = new Date().toISOString()
    const optimistic: Incident = { ...effectiveIncident, status: next }
    if (next === "IN_PROGRESS") {
      optimistic.in_progress_at = nowIso
    }
    if (next === "RESOLVED") {
      optimistic.resolved_at = nowIso
    }
    setLiveIncident(optimistic)
    setIsUpdatingStatus(true)
    try {
      const supabase = createClient()
      const updatePayload: Record<string, any> = { status: next }
      // On stocke les timestamps "dernière fois que" pour une chronologie stable
      if (next === "IN_PROGRESS") updatePayload.in_progress_at = nowIso
      if (next === "RESOLVED") updatePayload.resolved_at = nowIso
      const { error } = await supabase
        .from("incidents")
        .update(updatePayload)
        .eq("id", effectiveIncident.id)
      if (error) throw error
      onStatusChange?.()
    } catch (error) {
      clientLogger.error("incident-drawer updateStatus", error)
      setLiveIncident(previous)
      toast({
        title: "Impossible de modifier le statut",
        description: error instanceof Error ? error.message : "Une erreur est survenue",
        variant: "destructive",
      })
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  const archiveIncident = async () => {
    if (!effectiveIncident) return
    setIsArchiveDialogOpen(true)
  }

  const confirmArchiveIncident = async () => {
    if (!effectiveIncident) return
    setIsArchiving(true)
    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("incidents")
        .update({ status: "ARCHIVED" })
        .eq("id", effectiveIncident.id)
      if (error) {
        clientLogger.error("[incident.archive] Supabase error", error)
        toast({
          title: "Archivage impossible",
          description: error.message ?? "Erreur inconnue",
          variant: "destructive",
        })
        return
      }

      // Optimistic UI (et cohérence si la page n'est pas refetch immédiatement)
      setLiveIncident({ ...effectiveIncident, status: "ARCHIVED" })
      onStatusChange?.()
      toast({
        title: "Incident archivé",
        description: "Il est maintenant visible dans la vue « Archivés ».",
      })
      setTimeout(() => {
        onClose()
      }, 250)
    } catch (err: unknown) {
      clientLogger.error("[incident.archive] Unexpected error", err)
      toast({
        title: "Archivage impossible",
        description: "Une erreur inattendue est survenue lors de l'archivage.",
        variant: "destructive",
      })
    } finally {
      setIsArchiving(false)
      setIsArchiveDialogOpen(false)
    }
  }

  // Toggle multi-assignation avec assignation directe via incident_assignees
  const toggleStaffSelection = async (staffId: string) => {
    if (!effectiveIncident) return
    
    const isCurrentlyAssigned = selectedStaffIds.has(staffId)
    const newSelected = new Set(selectedStaffIds)
    const prevStatus = (effectiveIncident.status || "OPEN").toString().toUpperCase()
    
    setIsUpdatingStatus(true)
    try {
      const supabase = createClient()
      
      if (isCurrentlyAssigned) {
        // Désassigner - utiliser delete direct au lieu de RPC
        const { error } = await supabase
          .from("incident_assignees")
          .delete()
          .eq("incident_id", effectiveIncident.id)
          .eq("staff_id", staffId)
        if (error) throw error
        newSelected.delete(staffId)
        // Retirer de la liste des assignés affichés
        setAssignedStaffList(prev => prev.filter(s => s.id !== staffId))
      } else {
        // Assigner - utiliser insert direct au lieu de RPC
        const { error } = await supabase
          .from("incident_assignees")
          .insert({
            incident_id: effectiveIncident.id,
            staff_id: staffId,
          })
        if (error) {
          // Ignorer les erreurs de doublons
          if (error.code !== "23505") throw error
        }
        newSelected.add(staffId)
        // Ajouter à la liste des assignés affichés - chercher dans staffList d'abord
        const staffMember = staffList.find(s => s.id === staffId)
        if (staffMember) {
          setAssignedStaffList(prev => {
            if (prev.find(s => s.id === staffId)) return prev
            return [...prev, staffMember]
          })
        } else {
          // Si pas dans staffList, charger depuis la DB
          const { data: staffData } = await supabase
            .from("staff")
            .select("id, first_name, last_name, role, role_type, pole")
            .eq("id", staffId)
            .maybeSingle()
          if (staffData) {
            setAssignedStaffList(prev => {
              if (prev.find(s => s.id === staffId)) return prev
              return [...prev, {
                id: staffData.id,
                first_name: staffData.first_name,
                last_name: staffData.last_name,
                role: staffData.role,
                role_type: staffData.role_type,
                pole: staffData.pole || null,
              }]
            })
          }
        }
      }

      setSelectedStaffIds(newSelected)

      // Mettre à jour assigned_to et statut si nécessaire
      if (newSelected.size > 0 && (!effectiveIncident.assigned_to || prevStatus === "OPEN")) {
        const firstAssignedId = Array.from(newSelected)[0]
        await supabase
          .from("incidents")
          .update({
            assigned_to: firstAssignedId,
            status: "IN_PROGRESS",
          })
          .eq("id", effectiveIncident.id)

        // Optimistic UI
        setLiveIncident((prev) =>
          prev ? { ...prev, assigned_to: firstAssignedId, status: "IN_PROGRESS" } : prev
        )
      } else if (newSelected.size === 0 && effectiveIncident.assigned_to) {
        // Plus personne assigné
        await supabase
          .from("incidents")
          .update({
            assigned_to: null,
          })
          .eq("id", effectiveIncident.id)

        // Optimistic UI
        setLiveIncident((prev) => (prev ? { ...prev, assigned_to: null } : prev))
      }

      // Envoyer notification WhatsApp si on vient d'assigner quelqu'un
      if (!isCurrentlyAssigned && staffId) {
        fetch(`/api/incidents/${effectiveIncident.id}/notify-assignees`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ staffIds: [staffId], assignedBy: "le directeur" }),
        }).catch((err) => clientLogger.error("incident-drawer notify-assignees", err))
      }

      if (!isCurrentlyAssigned) {
        setAssignFeedback(
          newSelected.size > 0 && prevStatus === "OPEN"
            ? "Assignation effectuée, incident passé en « En cours »."
            : "Assignation mise à jour."
        )
      } else {
        setAssignFeedback("Assignation mise à jour.")
      }

      onStatusChange?.()
    } catch (error) {
      clientLogger.error("incident-drawer toggleAssignment", error)
      toast({
        title: "Assignation impossible",
        description: "Impossible de mettre à jour l'assignation pour le moment.",
        variant: "destructive",
      })
    } finally {
      setIsUpdatingStatus(false)
    }
  }

  // Fonction de compatibilité (non utilisée mais gardée pour référence)
  const handleAssign = async (staffId: string) => {
    await toggleStaffSelection(staffId)
  }

  const date = new Date(effectiveIncident.created_at)
  const formattedDate = format(date, "d MMMM yyyy 'à' HH:mm", { locale: fr })
  const timeStr = format(date, "HH:mm", { locale: fr })
  const locationsMap = effectiveIncident.location_id && locationName 
    ? { [effectiveIncident.location_id]: locationName } 
    : {}
  const displayLocation = getDisplayLocation(effectiveIncident, locationsMap)

  const primaryActionLabel =
    currentStatus === "OPEN"
      ? "Prendre en charge"
      : currentStatus === "IN_PROGRESS"
      ? "Marquer comme résolu"
      : currentStatus === "RESOLVED" && !hideArchiveButton
      ? "Archiver"
      : currentStatus === "ARCHIVED"
      ? "Désarchiver"
      : null

  const handlePrimaryAction = async () => {
    if (!effectiveIncident || !primaryActionLabel) return

    if (currentStatus === "OPEN") {
      await updateStatus("IN_PROGRESS")
      return
    }

    if (currentStatus === "IN_PROGRESS") {
      await updateStatus("RESOLVED")
      return
    }

    if (currentStatus === "RESOLVED" && !hideArchiveButton) {
      await archiveIncident()
    }

    if (currentStatus === "ARCHIVED") {
      // Simple et clair: remettre en "Résolu" (visible dans la vue Résolus).
      // Pour rouvrir complètement: utiliser les boutons de statut (Ouvert / En cours).
      await updateStatus("RESOLVED")
      toast({
        title: "Incident désarchivé",
        description: "Il est à nouveau visible dans la vue « Résolus ».",
      })
    }
  }

  const isCriticalPriority = (effectiveIncident.priority as Priority) === "Critical"

  const contentVariants = {
    hidden: { opacity: 0 },
    show: {
      opacity: 1,
      transition: { staggerChildren: 0.055, delayChildren: 0.02 },
    },
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 10 },
    show: {
      opacity: 1,
      y: 0,
      transition: { type: "spring", stiffness: 420, damping: 34 },
    },
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop - Transparent avec backdrop-blur pour garder le contexte visuel */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-slate-950/30"
          />

          {/* Slide-over - z-index supérieur pour être au-dessus du flux en direct */}
          <motion.div
            initial={{ x: "105%", opacity: 0.98 }}
            animate={{ x: 0 }}
            exit={{ x: "105%", opacity: 0.98 }}
            transition={{ type: "spring", damping: 32, stiffness: 320, mass: 0.7 }}
            className={cn(
              "fixed right-0 top-0 z-[60] h-full w-full max-w-2xl bg-white shadow-2xl transform-gpu will-change-transform",
              isCriticalPriority && "border-l-4 border-red-500 shadow-[0_0_0_1px_rgba(239,68,68,0.14),0_24px_70px_rgba(15,23,42,0.22)]"
            )}
          >
            {/* Theme glow (micro-interaction) */}
            <AnimatePresence mode="wait">
              <motion.div
                key={String(effectiveIncident.priority)}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.28, ease: "easeOut" }}
                className="pointer-events-none absolute inset-0 z-0"
                style={{
                  background: `radial-gradient(700px 420px at 0% 0%, ${priorityGlow(
                    effectiveIncident.priority as Priority
                  )} 0%, transparent 60%)`,
                }}
              />
            </AnimatePresence>

            <div className="relative z-10 flex h-full flex-col">
              {/* Header */}
              <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
                <h2 className="text-xl font-semibold text-slate-900">
                  Détails de l&apos;incident
                </h2>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={onClose}
                  className="h-8 w-8"
                >
                  <X className="h-4 w-4" />
                </Button>
              </div>

              {/* Content */}
              <motion.div
                variants={contentVariants}
                initial="hidden"
                animate="show"
                className="flex-1 overflow-y-auto px-6 pb-24"
              >
                <Dialog open={isArchiveDialogOpen} onOpenChange={setIsArchiveDialogOpen}>
                  <DialogContent>
                    <DialogHeader>
                      <DialogTitle>Archiver l’incident ?</DialogTitle>
                      <DialogDescription>
                        Il sera masqué de la vue <strong>Actifs</strong> et restera consultable dans <strong>Archivés</strong>.
                        {`\n`}
                        Tu pourras le désarchiver plus tard depuis ce même écran.
                      </DialogDescription>
                    </DialogHeader>
                    <DialogFooter>
                      <Button
                        variant="outline"
                        onClick={() => setIsArchiveDialogOpen(false)}
                        disabled={isArchiving}
                      >
                        Annuler
                      </Button>
                      <Button
                        className="bg-slate-900 text-white hover:bg-slate-800"
                        onClick={confirmArchiveIncident}
                        disabled={isArchiving}
                      >
                        {isArchiving ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin mr-2" />
                            Archivage...
                          </>
                        ) : (
                          "Archiver"
                        )}
                      </Button>
                    </DialogFooter>
                  </DialogContent>
                </Dialog>

                {/* Dynamic Header (status + priorité) */}
                <motion.div
                  variants={itemVariants}
                  className={cn(
                    "sticky top-0 z-40 -mx-6 mb-5 bg-white/70 px-6 py-3 shadow-sm backdrop-blur-sm",
                    isCriticalPriority && "shadow-[inset_3px_0_0_rgba(239,68,68,0.35)]"
                  )}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    {/* Priorité (pastilles fines) */}
                    <div
                      className={cn(
                        "flex h-9 items-center gap-1.5 rounded-full bg-white/65 px-2 ring-1 ring-white/20 shadow-sm backdrop-blur-sm",
                        isUpdatingPriority && "opacity-60 pointer-events-none"
                      )}
                      aria-label="Priorité"
                    >
                      {priorityOrder.map((p) => {
                        const active = (effectiveIncident.priority as Priority) === p
                        return (
                          <button
                            key={p}
                            type="button"
                            onClick={() => updatePriority(p)}
                            title={translatePriority(p)}
                            aria-label={`Priorité: ${translatePriority(p)}`}
                            className={cn(
                              "relative grid h-8 w-8 place-items-center rounded-full transition",
                              active && "shadow-[inset_0_1px_2px_rgba(15,23,42,0.18)]"
                            )}
                            disabled={isUpdatingPriority}
                          >
                            {active && (
                              <span className="pointer-events-none absolute inset-0 rounded-full bg-gradient-to-b from-white/55 to-transparent" />
                            )}
                            <motion.span
                              layout
                              animate={{ scale: active ? 1.25 : 1 }}
                              transition={{ type: "spring", stiffness: 560, damping: 36 }}
                              className={cn(
                                "h-2.5 w-2.5 rounded-full",
                                priorityDot(p),
                                active
                                  ? cn(
                                      "ring-2 ring-offset-2 ring-offset-white/70 opacity-100",
                                      p === "Critical" && "ring-red-500",
                                      p === "High" && "ring-orange-400",
                                      p === "Medium" && "ring-amber-400",
                                      p === "Low" && "ring-slate-400"
                                    )
                                  : "opacity-70"
                              )}
                            />
                          </button>
                        )
                      })}
                      <div className="ml-1 hidden items-center text-xs text-slate-600 sm:flex">
                        <span className="mr-1 text-slate-500">Priorité :</span>
                        <span className="font-semibold text-slate-800">
                          {translatePriority(effectiveIncident.priority as Priority)}
                        </span>
                      </div>
                    </div>

                    {/* Statut (badge -> dropdown) */}
                    <div className={cn(isUpdatingStatus && "opacity-60 pointer-events-none")}>
                      <Select
                        value={currentStatus as StatusSelectValue}
                        onValueChange={(v) => {
                          const next = v as StatusSelectValue
                          if (next === "ARCHIVE") {
                            setIsArchiveDialogOpen(true)
                            return
                          }
                          updateStatus(next as StatusKey)
                        }}
                      >
                        <SelectTrigger
                          className={cn(
                            "h-9 w-[160px] rounded-full border-0 px-3 shadow-sm ring-1 ring-slate-200/60 backdrop-blur-md focus:ring-2 focus:ring-slate-300/60",
                            statusStyles[currentStatus].badge
                          )}
                          disabled={isUpdatingStatus}
                        >
                          <SelectValue placeholder="Statut" />
                        </SelectTrigger>
                        <SelectContent align="end" className="min-w-[190px]">
                          <SelectItem value="OPEN">Ouvert</SelectItem>
                          <SelectItem value="IN_PROGRESS">En cours</SelectItem>
                          <SelectItem value="RESOLVED">Résolu</SelectItem>
                          <SelectItem value="ARCHIVED" disabled={currentStatus !== "ARCHIVED"}>
                            Archivé
                          </SelectItem>
                          {!hideArchiveButton && currentStatus === "RESOLVED" && (
                            <SelectItem value="ARCHIVE">Archiver…</SelectItem>
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>
                </motion.div>

                {/* Zone d'upload / Photo - Pleine largeur avec zoom */}
                <motion.div variants={itemVariants} className="mb-6">
                  {effectiveIncident.photo_url || imagePreview ? (
                    <div
                      onClick={() => {
                        if (effectiveIncident.photo_url) {
                          setIsPhotoModalOpen(true)
                        }
                      }}
                      className={`group relative aspect-video w-full overflow-hidden rounded-2xl bg-slate-100 transition-transform duration-200 ${
                        effectiveIncident.photo_url ? "cursor-zoom-in hover:scale-[1.02]" : ""
                      }`}
                    >
                      <Image
                        src={imagePreview || effectiveIncident.photo_url || ""}
                        alt={`Incident - ${displayLocation}`}
                        fill
                        className="object-cover"
                        sizes="(max-width: 768px) 100vw, 672px"
                        loading="lazy"
                      />
                      {/* Overlay hover */}
                      <div className="pointer-events-none absolute inset-0 opacity-0 transition-opacity duration-200 group-hover:opacity-100">
                        <div className="absolute inset-0 bg-gradient-to-t from-black/40 via-transparent to-transparent" />
                      </div>
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation()
                          fileInputRef.current?.click()
                        }}
                        className={cn(
                          "absolute bottom-3 right-3 inline-flex items-center gap-2 rounded-full bg-white/90 px-3 py-2 text-xs font-semibold text-slate-800 shadow-sm backdrop-blur transition",
                          "opacity-0 group-hover:opacity-100 hover:bg-white"
                        )}
                      >
                        <Upload className="h-4 w-4" />
                        Remplacer
                      </button>
                      {imagePreview && !effectiveIncident.photo_url && (
                        <div className="absolute inset-0 flex items-center justify-center bg-black/50">
                          <div className="text-center text-white">
                            <Loader2 className="mx-auto h-8 w-8 animate-spin mb-2" />
                            <p className="text-sm">Traitement de l'image...</p>
                          </div>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      className="group relative aspect-video w-full cursor-pointer overflow-hidden rounded-2xl border-2 border-dashed border-slate-300 bg-slate-50"
                    >
                      <div className="flex h-full flex-col items-center justify-center p-6">
                        <ImageIcon className="h-12 w-12 text-slate-400 mb-3" />
                        <p className="mb-2 text-sm font-medium text-slate-600">
                          Aucune photo disponible
                        </p>
                        <p className="mb-4 text-xs text-slate-500 text-center">
                          Ajoutez une photo si le jardinier a oublié de la prendre
                        </p>
                      </div>
                    </div>
                  )}

                  {/* Zone d'upload */}
                  <div className="mt-4">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleImageSelect}
                      className="hidden"
                    />
                    {imagePreview && (
                      <div className="mb-3 flex items-center gap-3">
                        <Button
                          onClick={handleImageUpload}
                          disabled={isUploadingPhoto}
                          className="flex items-center gap-2 bg-[#064e3b] text-white hover:bg-[#064e3b]/90"
                        >
                          {isUploadingPhoto ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              Upload en cours...
                            </>
                          ) : (
                            <>
                              <Upload className="h-4 w-4" />
                              Enregistrer la photo
                            </>
                          )}
                        </Button>
                        <Button
                          variant="outline"
                          onClick={() => {
                            setImagePreview(null)
                            if (fileInputRef.current) {
                              fileInputRef.current.value = ""
                            }
                          }}
                          disabled={isUploadingPhoto}
                        >
                          Annuler
                        </Button>
                      </div>
                    )}
                    <Button
                      type="button"
                      variant="outline"
                      onClick={() => fileInputRef.current?.click()}
                      className="w-full flex items-center justify-center gap-2"
                      disabled={isUploadingPhoto || !!imagePreview}
                    >
                      <Upload className="h-4 w-4" />
                      {effectiveIncident.photo_url ? "Remplacer la photo" : "Ajouter une photo"}
                    </Button>
                  </div>
                </motion.div>

                {/* Layout premium (titre + tags + timeline) */}
                <motion.div variants={itemVariants} className="mb-6">
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <MapPin className="h-4 w-4 text-slate-400" />
                        <span className="truncate">
                          {courseName ? `Parcours : ${courseName}` : "Incident"}
                          {effectiveIncident.loop ? ` · ${effectiveIncident.loop}` : ""}
                        </span>
                      </div>

                      <h3 className="mt-2 truncate text-3xl font-extrabold tracking-tight text-slate-900">
                        {displayLocation}
                      </h3>

                      <div className="mt-3 flex flex-wrap items-center gap-2">
                        <PoleBadge pole={effectiveIncident.pole} className="text-[11px] px-2 py-0.5" />
                        {effectiveIncident.assigned_to && (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                            Assigné
                          </span>
                        )}
                        {currentStatus === "ARCHIVED" && (
                          <span className="inline-flex items-center rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                            Archivé
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="shrink-0 text-right">
                      <div className="text-xs font-medium text-slate-500">Créé</div>
                      <div className="text-xs font-semibold text-slate-700">{formattedDate}</div>
                    </div>
                  </div>

                  {/* Timeline épurée */}
                  <div className="mt-5 rounded-2xl border border-slate-200/60 bg-white p-5">
                    <p className="mb-4 text-xs font-semibold uppercase tracking-wide text-slate-500">
                      Chronologie
                    </p>

                    <div className="relative pl-6">
                      <div className="absolute left-2 top-1 bottom-1 w-px border-l border-dashed border-slate-200" />

                      <div className="space-y-4">
                        <div className="relative">
                          <div className="absolute left-[-18px] top-2 h-2 w-2 rounded-full bg-emerald-500" />
                          <div className="text-sm text-slate-800">
                            <p className="font-semibold">Signalement créé</p>
                            <p className="text-xs text-slate-500">
                              {formattedDate} · {timeStr}
                            </p>
                            {effectiveIncident.reported_by && (
                              <p className="mt-0.5 text-xs text-slate-500">
                                Expéditeur : {effectiveIncident.reported_by}
                              </p>
                            )}
                          </div>
                        </div>

                        {(effectiveIncident.in_progress_at || currentStatus === "IN_PROGRESS") && (
                          <div className="relative">
                            <div className="absolute left-[-18px] top-2 h-2 w-2 rounded-full bg-amber-500" />
                            <div className="text-sm text-slate-800">
                              <p className="font-semibold">
                                {currentStatus === "IN_PROGRESS" ? "En cours" : "Pris en charge"}
                              </p>
                              {effectiveIncident.in_progress_at ? (
                                <p className="text-xs text-slate-500">
                                  {new Date(effectiveIncident.in_progress_at).toLocaleString("fr-FR", {
                                    dateStyle: "full",
                                    timeStyle: "short",
                                  })}
                                </p>
                              ) : (
                                <p className="text-xs text-slate-500">Statut actuel : en cours de traitement</p>
                              )}
                            </div>
                          </div>
                        )}

                        {effectiveIncident.resolved_at && (
                          <div className="relative">
                            <div className="absolute left-[-18px] top-2 h-2 w-2 rounded-full bg-emerald-600" />
                            <div className="text-sm text-slate-800">
                              <p className="font-semibold">Marqué comme résolu</p>
                              <p className="text-xs text-slate-500">
                                {new Date(effectiveIncident.resolved_at).toLocaleString("fr-FR", {
                                  dateStyle: "full",
                                  timeStyle: "short",
                                })}
                              </p>
                            </div>
                          </div>
                        )}

                        {currentStatus === "ARCHIVED" && (
                          <div className="relative">
                            <div className="absolute left-[-18px] top-2 h-2 w-2 rounded-full bg-slate-400" />
                            <div className="text-sm text-slate-800">
                              <p className="font-semibold">Archivé</p>
                              <p className="text-xs text-slate-500">
                                Statut actuel : archivé (retiré du tableau principal)
                              </p>
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>

                  {effectiveIncident.description && (
                    <div className="mt-5">
                      <p className="mb-2 text-sm font-semibold text-slate-700">Description</p>
                      <p className="text-sm leading-relaxed text-slate-900">{effectiveIncident.description}</p>
                    </div>
                  )}
                </motion.div>

                {/* Multi-Assignation */}
                <motion.div variants={itemVariants} className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2 text-sm text-slate-600">
                      <Users className="h-4 w-4" />
                      <span>Assignation</span>
                    </div>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setAssignOpen((v) => !v)}
                      className="flex items-center gap-2 bg-white hover:bg-slate-50"
                    >
                      <Sparkles className="h-4 w-4 text-amber-500" />
                      {selectedStaffIds.size > 0 ? `${selectedStaffIds.size} sélectionné${selectedStaffIds.size > 1 ? "s" : ""}` : "Assigner"}
                    </Button>
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    Assigner une personne passe automatiquement l&apos;incident en &quot;En cours&quot;.
                  </p>

                  {/* Avatar Stack - Affichage horizontal des assignés */}
                  {assignedStaffList.length > 0 && (
                    <div className="flex items-center gap-2 mb-3 flex-wrap">
                      <div className="flex -space-x-2">
                        {assignedStaffList.map((member) => {
                          const initials = `${(member.first_name || "").charAt(0)}${(member.last_name || "").charAt(0)}`.toUpperCase()
                          return (
                            <div
                              key={member.id}
                              className="h-10 w-10 rounded-full bg-emerald-100 text-emerald-700 border-2 border-white flex items-center justify-center font-semibold text-sm shadow-sm hover:scale-110 transition-transform cursor-pointer"
                              title={`${member.first_name} ${member.last_name}`}
                            >
                              {initials || "?"}
                            </div>
                          )
                        })}
                      </div>
                      {assignedStaffList.length > 1 && (
                        <span className="text-sm text-slate-600 font-medium">
                          {assignedStaffList.length} personnes assignées
                        </span>
                      )}
                    </div>
                  )}

                  {assignFeedback && (
                    <p className="mt-2 text-xs text-emerald-700">{assignFeedback}</p>
                  )}
                  <AnimatePresence>
                    {assignOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: -6 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -6 }}
                        className="relative"
                      >
                        <div className="rounded-2xl border border-slate-200 bg-white/95 backdrop-blur-md shadow-2xl p-4 z-50">
                          {loadingStaff ? (
                            <div className="flex items-center justify-center py-4 text-slate-500 text-sm">
                              <Loader2 className="h-4 w-4 animate-spin mr-2" /> Chargement...
                            </div>
                          ) : staffList.length === 0 ? (
                            <div className="py-3 text-sm text-slate-500 text-center">Aucun membre pour ce pôle</div>
                          ) : (
                            <div className="space-y-2 max-h-64 overflow-y-auto">
                              {staffList.map((member) => {
                                const initials = `${(member.first_name || "").charAt(0)}${(member.last_name || "").charAt(0)}`.toUpperCase()
                                const isSelected = selectedStaffIds.has(member.id)
                                return (
                                  <button
                                    key={member.id}
                                    onClick={(e) => {
                                      e.stopPropagation()
                                      toggleStaffSelection(member.id)
                                    }}
                                    disabled={isUpdatingStatus}
                                    className={`w-full flex items-center gap-3 rounded-xl border transition-all p-3 text-left ${
                                      isSelected
                                        ? "border-emerald-300 bg-emerald-50 hover:bg-emerald-100 shadow-sm"
                                        : "border-slate-200 bg-white hover:bg-slate-50"
                                    } ${isUpdatingStatus ? "opacity-50 cursor-wait" : ""}`}
                                  >
                                    <div className={`h-10 w-10 rounded-full flex items-center justify-center font-semibold ${
                                      isSelected ? "bg-emerald-500 text-white" : "bg-slate-100 text-slate-700"
                                    }`}>
                                      {initials || "?"}
                                    </div>
                                    <div className="flex-1">
                                      <p className="text-sm font-semibold text-slate-900">
                                        {member.first_name} {member.last_name}
                                      </p>
                                      <p className="text-xs text-slate-500">
                                        {member.role_type || "Staff"} {member.role ? `· ${member.role}` : ""}
                                      </p>
                                    </div>
                                    {isSelected && (
                                      <div className="h-5 w-5 rounded-full bg-emerald-500 flex items-center justify-center">
                                        <span className="text-white text-xs">✓</span>
                                      </div>
                                    )}
                                  </button>
                                )
                              })}
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </motion.div>

                {/* Note interne avec sauvegarde auto */}
                <motion.div variants={itemVariants} className="border-t border-slate-200 pt-6">
                  <div className="mb-2 flex items-center justify-between">
                    <label className="block text-sm font-medium text-slate-900">
                      Note interne du Directeur
                    </label>
                    {isSaving ? (
                      <div className="flex items-center gap-1.5 text-xs text-slate-500">
                        <Loader2 className="h-3 w-3 animate-spin" />
                        <span>Enregistrement...</span>
                      </div>
                    ) : lastSavedAt ? (
                      <div className="text-xs text-slate-500">
                        Enregistré à{" "}
                        {lastSavedAt.toLocaleTimeString("fr-FR", {
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    ) : null}
                  </div>
                  <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ajoutez une note pour le directeur..."
                    className="min-h-[120px] resize-none border-slate-300 focus:border-[#064e3b] focus:ring-[#064e3b]"
                  />
                  <p className="mt-2 text-xs text-slate-500">
                    La note est sauvegardée automatiquement
                  </p>
                </motion.div>
              </motion.div>

              {/* Sticky action bar */}
              {primaryActionLabel && (
                <div className="shrink-0 z-20 sticky bottom-0 bg-white/75 px-6 py-4 shadow-[0_-1px_0_rgba(15,23,42,0.04)] backdrop-blur-sm">
                  <Button
                    className={cn(
                      "h-11 w-full justify-center gap-2 rounded-xl text-white shadow-lg",
                      currentStatus === "OPEN" && "bg-slate-900 hover:bg-slate-800",
                      currentStatus === "IN_PROGRESS" && "bg-[#064e3b] hover:bg-[#064e3b]/90",
                      currentStatus === "RESOLVED" && "bg-slate-900 hover:bg-slate-800",
                      currentStatus === "ARCHIVED" && "bg-slate-900 hover:bg-slate-800"
                    )}
                    onClick={handlePrimaryAction}
                    disabled={isUpdatingStatus || isArchiving}
                  >
                    {currentStatus === "OPEN" && <ShieldCheck className="h-4 w-4" />}
                    {currentStatus === "IN_PROGRESS" && <CheckCircle2 className="h-4 w-4" />}
                    {currentStatus === "RESOLVED" && !hideArchiveButton && !isArchiving && (
                      <Archive className="h-4 w-4" />
                    )}
                    {currentStatus === "RESOLVED" && !hideArchiveButton && isArchiving && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    {primaryActionLabel}
                  </Button>
                </div>
              )}

            </div>
          </motion.div>

          {/* Modale photo full-screen */}
          {effectiveIncident.photo_url && (
            <PhotoModal
              isOpen={isPhotoModalOpen}
              onClose={() => setIsPhotoModalOpen(false)}
              imageUrl={effectiveIncident.photo_url}
              alt={`Photo du trou ${effectiveIncident.hole_number}`}
            />
          )}
        </>
      )}
    </AnimatePresence>
  )
}
