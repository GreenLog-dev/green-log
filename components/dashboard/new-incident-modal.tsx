"use client"

import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, Upload, Loader2, ArrowLeft, MapPin } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { PoleSelector } from "./pole-selector"
import { PoleType, Priority, IncidentCategory } from "@/lib/types"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { useUserContext } from "@/lib/user-context"

interface NewIncidentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: () => void
}

interface Location {
  id: string
  name: string
  code: string
}

export function NewIncidentModal({ open, onOpenChange, onSuccess }: NewIncidentModalProps) {
  const [step, setStep] = useState<"pole" | "details">("pole")
  const [selectedPole, setSelectedPole] = useState<PoleType | null>(null)
  const [location, setLocation] = useState<string>("")
  const [category, setCategory] = useState<IncidentCategory>("Autre")
  const [description, setDescription] = useState<string>("")
  const [priority, setPriority] = useState<Priority>("Medium")
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [locations, setLocations] = useState<Location[]>([])
  const [categories, setCategories] = useState<{ id: string; name: string }[]>([])
  const [loadingLocations, setLoadingLocations] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? ""

  // Charger les lieux depuis la base de données quand un pôle est sélectionné
  useEffect(() => {
    const loadLocations = async () => {
      if (!selectedPole || step !== "details") {
        setLocations([])
        return
      }

      setLoadingLocations(true)
      try {
        const supabase = createClient()
        
        // Récupérer le pole_id depuis la table poles
        const { data: poleData } = await supabase
          .from("poles")
          .select("id")
          .eq("club_id", clubId)
          .eq("name", selectedPole)
          .eq("is_active", true)
          .single()

        if (!poleData) {
          setLocations([])
          return
        }

        // Récupérer les catégories du pôle
        const { data: categories } = await supabase
          .from("categories")
          .select("id")
          .eq("club_id", clubId)
          .eq("pole_id", poleData.id)
          .eq("is_active", true)

        if (!categories || categories.length === 0) {
          setLocations([])
          return
        }

        const categoryIds = categories.map(c => c.id)

        // Récupérer les sous-catégories
        const { data: subcategories } = await supabase
          .from("subcategories")
          .select("id")
          .eq("club_id", clubId)
          .in("category_id", categoryIds)
          .eq("is_active", true)

        if (!subcategories || subcategories.length === 0) {
          setLocations([])
          return
        }

        const subcategoryIds = subcategories.map(s => s.id)

        // Récupérer les lieux
        const { data: locationsData, error } = await supabase
          .from("locations")
          .select("id, name, code")
          .eq("club_id", clubId)
          .in("subcategory_id", subcategoryIds)
          .eq("is_active", true)
          .order("name", { ascending: true })

        if (error) throw error
        setLocations(locationsData || [])
      } catch (error) {
        clientLogger.error("new-incident-modal loadLocations", error)
        setLocations([])
      } finally {
        setLoadingLocations(false)
      }
    }

    loadLocations()
  }, [selectedPole, step])

  const handlePoleSelect = (pole: PoleType) => {
    setSelectedPole(pole)
    setLocation("") // Reset location when pole changes
    setStep("details")
  }

  const handleBack = () => {
    setStep("pole")
    setSelectedPole(null)
    setLocation("")
  }

  const handleImageSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (file) {
      if (file.size > 10 * 1024 * 1024) {
        toast({
          title: "Erreur",
          description: "L'image est trop volumineuse (max 10MB)",
          variant: "destructive",
        })
        return
      }
      setImageFile(file)
      const reader = new FileReader()
      reader.onloadend = () => {
        setImagePreview(reader.result as string)
      }
      reader.readAsDataURL(file)
    }
  }

  const handleRemoveImage = () => {
    setImageFile(null)
    setImagePreview(null)
    if (fileInputRef.current) {
      fileInputRef.current.value = ""
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!selectedPole || !location || !description) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs obligatoires",
        variant: "destructive",
      })
      return
    }

    setIsSubmitting(true)

    try {
      const supabase = createClient()

      // Déterminer course_id / hole_number / loop
      const isSportif = selectedPole.toUpperCase() === "SPORTIF"
      let courseId: string | null = null
      let holeNumber: number | null = null
      let loop: "Aller" | "Retour" | null = null
      
      if (isSportif) {
        // Pour SPORTIF, extraire le numéro du trou depuis la location (ex: "Trou 4")
        const match = location.match(/Trou (\d+)/)
        if (match) {
          holeNumber = parseInt(match[1])
          
          // Récupérer le parcours par défaut (ou le premier actif)
          const { data: courses } = await supabase
            .from("courses")
            .select("id")
            .eq("club_id", clubId)
            .eq("is_active", true)
            .limit(1)
            .single()
          
          if (courses) {
            courseId = courses.id
          }
        }
      } else {
        // Hors parcours : on n'envoie pas de course/trou
        courseId = null
        holeNumber = null
        loop = null
      }

      loop = holeNumber ? (holeNumber > 9 ? "Retour" : "Aller") : null

      // Upload de l'image si présente
      let photoUrl: string | null = null
      if (imageFile) {
        try {
          const supabase = createClient()
          const fileExt = imageFile.name.split(".").pop() || "jpg"
          const fileName = `${Date.now()}-${Math.random().toString(36).substring(7)}.${fileExt}`
          const filePath = `${clubId}/${fileName}`

          const { data: uploadData, error: uploadError } = await supabase.storage
            .from("incident-photos")
            .upload(filePath, imageFile, {
              cacheControl: "3600",
              upsert: false,
            })

          if (uploadError) throw uploadError

          const { data: urlData } = supabase.storage
            .from("incident-photos")
            .getPublicUrl(filePath)

          photoUrl = urlData.publicUrl
        } catch (error) {
          clientLogger.error("new-incident-modal uploadImage", error)
          toast({
            title: "Attention",
            description: "L'image n'a pas pu être uploadée, mais l'incident sera créé",
            variant: "default",
          })
        }
      }

      // Créer l'incident
      const { data: incident, error: insertError } = await supabase
        .from("incidents")
        .insert({
          club_id: clubId,
          course_id: courseId,
          hole_number: isSportif ? (holeNumber ?? null) : null,
          loop,
          category,
          description,
          priority,
          status: "OPEN",
          reported_by: "manual", // Marqueur pour les incidents créés manuellement
          photo_url: photoUrl,
          pole: selectedPole,
          location,
          ticket_code: null, // laisser le trigger générer
        })
        .select()
        .single()

      if (insertError || !incident) {
        throw new Error(insertError?.message || "Erreur lors de la création de l'incident")
      }

      toast({
        title: "Incident créé",
        description: `Le signalement a été créé avec succès.`,
      })

      // Réinitialiser le formulaire
      setStep("pole")
      setSelectedPole(null)
      setLocation("")
      setCategory("Autre")
      setDescription("")
      setPriority("Medium")
      setImageFile(null)
      setImagePreview(null)

      onSuccess?.()
      onOpenChange(false)
    } catch (error) {
      toast({
        title: "Erreur",
        description: error instanceof Error ? error.message : "Erreur lors de la création",
        variant: "destructive",
      })
    } finally {
      setIsSubmitting(false)
    }
  }


  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-xl font-extrabold tracking-tight text-[#064e3b]">
            Nouveau Signalement
          </DialogTitle>
        </DialogHeader>

        <AnimatePresence mode="wait">
          {step === "pole" ? (
            <motion.div
              key="pole"
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 20 }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
            >
              <div className="mb-4">
                <p className="text-sm text-slate-600">
                  Sélectionnez le pôle concerné par ce signalement
                </p>
              </div>
              <PoleSelector
                onSelectPole={handlePoleSelect}
                selectedPole={selectedPole}
              />
            </motion.div>
          ) : (
            <motion.form
              key="details"
              initial={{ opacity: 0, x: 20 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -20 }}
              transition={{ type: "spring", stiffness: 100, damping: 20 }}
              onSubmit={handleSubmit}
              className="space-y-6"
            >
              {/* Bouton retour */}
              <Button
                type="button"
                variant="ghost"
                onClick={handleBack}
                className="mb-2"
              >
                <ArrowLeft className="h-4 w-4 mr-2" />
                Retour
              </Button>

              {/* Pôle sélectionné */}
              <div className="p-3 bg-slate-50/80 rounded-2xl border border-white/20 shadow-sm backdrop-blur-md">
                <p className="text-xs text-slate-500 mb-1">Pôle sélectionné</p>
                <p className="text-sm font-semibold text-slate-900">{selectedPole}</p>
              </div>

              {/* Location */}
              <div className="space-y-2">
                <Label htmlFor="location" className="text-sm font-medium text-slate-700">
                  Emplacement <span className="text-red-500">*</span>
                </Label>
                <Select value={location} onValueChange={setLocation}>
                  <SelectTrigger id="location" className="w-full">
                    <SelectValue placeholder="Sélectionnez un emplacement">
                      {location || "Sélectionnez un emplacement"}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {loadingLocations ? (
                      <SelectItem value="loading" disabled>
                        <div className="flex items-center gap-2">
                          <Loader2 className="h-4 w-4 animate-spin text-slate-400" />
                          Chargement des lieux...
                        </div>
                      </SelectItem>
                    ) : locations.length === 0 ? (
                      <SelectItem value="no-location" disabled>
                        Aucun lieu disponible pour ce pôle
                      </SelectItem>
                    ) : (
                      locations.map((loc) => (
                        <SelectItem key={loc.id} value={loc.name}>
                          <div className="flex items-center gap-2">
                            <MapPin className="h-4 w-4 text-slate-400" />
                            {loc.name}
                            {loc.code && (
                              <span className="text-xs text-slate-500">({loc.code})</span>
                            )}
                          </div>
                        </SelectItem>
                      ))
                    )}
                  </SelectContent>
                </Select>
              </div>

              {/* Catégorie */}
              <div className="space-y-2">
                <Label htmlFor="category" className="text-sm font-medium text-slate-700">
                  Catégorie
                </Label>
                <Select value={category} onValueChange={(value) => setCategory(value as IncidentCategory)}>
                  <SelectTrigger id="category" className="w-full">
                    <SelectValue placeholder="Choisir une catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Autre">Autre</SelectItem>
                    {categories.map((c) => (
                      <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Description */}
              <div className="space-y-2">
                <Label htmlFor="description" className="text-sm font-medium text-slate-700">
                  Description <span className="text-red-500">*</span>
                </Label>
                <Textarea
                  id="description"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Décrivez le problème..."
                  rows={4}
                  className="resize-none"
                  required
                />
              </div>

              {/* Priorité */}
              <div className="space-y-2">
                <Label htmlFor="priority" className="text-sm font-medium text-slate-700">
                  Priorité
                </Label>
                <Select value={priority} onValueChange={(value) => setPriority(value as Priority)}>
                  <SelectTrigger id="priority" className="w-full">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="Low">Basse</SelectItem>
                    <SelectItem value="Medium">Moyenne</SelectItem>
                    <SelectItem value="High">Haute</SelectItem>
                    <SelectItem value="Critical">Critique</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              {/* Photo */}
              <div className="space-y-2">
                <Label className="text-sm font-medium text-slate-700">Photo (optionnelle)</Label>
                {imagePreview ? (
                  <div className="relative">
                    <img
                      src={imagePreview}
                      alt="Preview"
                      className="w-full h-48 object-cover rounded-lg border border-slate-200"
                    />
                    <Button
                      type="button"
                      variant="destructive"
                      size="sm"
                      onClick={handleRemoveImage}
                      className="absolute top-2 right-2"
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center justify-center w-full h-32 border-2 border-dashed border-slate-300 rounded-lg cursor-pointer hover:border-[#064e3b] transition-colors">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      onChange={handleImageSelect}
                      className="hidden"
                      id="image-upload"
                    />
                    <label
                      htmlFor="image-upload"
                      className="flex flex-col items-center justify-center cursor-pointer"
                    >
                      <Upload className="h-8 w-8 text-slate-400 mb-2" />
                      <span className="text-sm text-slate-600">Cliquez pour ajouter une photo</span>
                    </label>
                  </div>
                )}
              </div>

              {/* Boutons */}
              <div className="flex justify-end gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => onOpenChange(false)}
                  disabled={isSubmitting}
                >
                  Annuler
                </Button>
                <Button
                  type="submit"
                  className="bg-[#064e3b] hover:bg-[#064e3b]/90 text-white"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="h-4 w-4 mr-2 animate-spin" />
                      Création...
                    </>
                  ) : (
                    "Créer le signalement"
                  )}
                </Button>
              </div>
            </motion.form>
          )}
        </AnimatePresence>
      </DialogContent>
    </Dialog>
  )
}
