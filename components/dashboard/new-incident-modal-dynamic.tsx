"use client"

import { useState, useRef, useEffect } from "react"
import { motion, AnimatePresence } from "framer-motion"
import { X, Upload, Loader2, ArrowLeft, MapPin, ChevronRight } from "lucide-react"
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog"
import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Label } from "@/components/ui/label"
import { useToast } from "@/components/ui/use-toast"
import { PoleSelector } from "./pole-selector"
import { Incident, PoleType, Priority } from "@/lib/types"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { uploadImageToStorage } from "@/lib/whatsapp/storage"
import { useUserContext } from "@/lib/user-context"

interface NewIncidentModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  onSuccess?: (incident?: Incident) => void
}

interface Category {
  id: string
  name: string
  pole: string
}

interface Subcategory {
  id: string
  name: string
  category_id: string
}

interface Location {
  id: string
  name: string
  code: string
  subcategory_id: string
}

interface Course {
  id: string
  name: string
  hole_count: number
}

export function NewIncidentModalDynamic({ open, onOpenChange, onSuccess }: NewIncidentModalProps) {
  const [step, setStep] = useState<"pole" | "details">("pole")
  const [selectedPole, setSelectedPole] = useState<PoleType | null>(null)
  const [selectedCourseId, setSelectedCourseId] = useState<string>("")
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("")
  const [selectedSubcategoryId, setSelectedSubcategoryId] = useState<string>("")
  const [selectedLocationId, setSelectedLocationId] = useState<string>("")
  const [selectedHoleNumber, setSelectedHoleNumber] = useState<number | null>(null)
  const [selectedLoop, setSelectedLoop] = useState<"Aller" | "Retour" | null>(null)
  const [description, setDescription] = useState<string>("")
  const [priority, setPriority] = useState<Priority>("Medium")
  const [imageFile, setImageFile] = useState<File | null>(null)
  const [imagePreview, setImagePreview] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)
  
  // Données chargées dynamiquement
  const [categories, setCategories] = useState<Category[]>([])
  const [subcategories, setSubcategories] = useState<Subcategory[]>([])
  const [locations, setLocations] = useState<Location[]>([])
  const [courses, setCourses] = useState<Course[]>([])
  const [loadingCategories, setLoadingCategories] = useState(false)
  const [loadingSubcategories, setLoadingSubcategories] = useState(false)
  const [loadingLocations, setLoadingLocations] = useState(false)
  
  const fileInputRef = useRef<HTMLInputElement>(null)
  const { toast } = useToast()
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? ""

  // Charger les catégories quand un pôle est sélectionné
  useEffect(() => {
    if (selectedPole && step === "details") {
      loadCategories()
      if (selectedPole === "SPORTIF") {
        loadCourses()
      }
    }
  }, [selectedPole, step])

  // Charger les sous-catégories quand une catégorie est sélectionnée
  useEffect(() => {
    if (selectedCategoryId) {
      loadSubcategories()
      setSelectedSubcategoryId("")
      setSelectedLocationId("")
    }
  }, [selectedCategoryId])

  // Charger les lieux quand une sous-catégorie est sélectionnée
  useEffect(() => {
    if (selectedSubcategoryId) {
      loadLocations()
      setSelectedLocationId("")
    }
  }, [selectedSubcategoryId])

  // Déduire automatiquement le trou/boucle quand un lieu sportif est choisi
  useEffect(() => {
    if (selectedPole !== "SPORTIF") {
      setSelectedHoleNumber(null)
      setSelectedLoop(null)
      return
    }

    const selectedLocation = locations.find((l) => l.id === selectedLocationId)
    if (selectedLocation?.name) {
      const match = selectedLocation.name.match(/Trou\s*(\d+)/i)
      const hole = match ? parseInt(match[1]) : null
      setSelectedHoleNumber(hole)
      setSelectedLoop(hole ? (hole > 9 ? "Retour" : "Aller") : null)
    } else {
      setSelectedHoleNumber(null)
      setSelectedLoop(null)
    }
  }, [selectedLocationId, selectedPole, locations])

  const loadCategories = async () => {
    if (!selectedPole) return
    setLoadingCategories(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("categories")
        .select("id, name, pole")
        .eq("club_id", clubId)
        .eq("pole", selectedPole)
        .eq("is_active", true)
        .order("display_order", { ascending: true })

      if (error) throw error
      setCategories(data || [])
    } catch (error) {
      clientLogger.error("new-incident-modal-dynamic loadCategories", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les catégories",
        variant: "destructive",
      })
    } finally {
      setLoadingCategories(false)
    }
  }

  const loadSubcategories = async () => {
    if (!selectedCategoryId) return
    setLoadingSubcategories(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("subcategories")
        .select("id, name, category_id")
        .eq("club_id", clubId)
        .eq("category_id", selectedCategoryId)
        .eq("is_active", true)
        .order("display_order", { ascending: true })

      if (error) throw error
      setSubcategories(data || [])
    } catch (error) {
      clientLogger.error("new-incident-modal-dynamic loadSubcategories", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les sous-catégories",
        variant: "destructive",
      })
    } finally {
      setLoadingSubcategories(false)
    }
  }

  const loadLocations = async () => {
    if (!selectedSubcategoryId) return
    setLoadingLocations(true)
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("locations")
        .select("id, name, code, subcategory_id")
        .eq("club_id", clubId)
        .eq("subcategory_id", selectedSubcategoryId)
        .eq("is_active", true)
        .order("name", { ascending: true })

      if (error) throw error
      setLocations(data || [])
    } catch (error) {
      clientLogger.error("new-incident-modal-dynamic loadLocations", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les lieux",
        variant: "destructive",
      })
    } finally {
      setLoadingLocations(false)
    }
  }

  const loadCourses = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("courses")
        .select("id, name, hole_count")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("name", { ascending: true })

      if (error) throw error
      setCourses(data || [])
      if (data && data.length > 0 && !selectedCourseId) {
        setSelectedCourseId(data[0].id)
      }
    } catch (error) {
      clientLogger.error("new-incident-modal-dynamic loadCourses", error)
    }
  }

  const handlePoleSelect = (pole: PoleType) => {
    setSelectedPole(pole)
    setSelectedCategoryId("")
    setSelectedSubcategoryId("")
    setSelectedLocationId("")
    setSelectedCourseId("")
    setSelectedHoleNumber(null)
    setSelectedLoop(null)
    setStep("details")
  }

  const handleBack = () => {
    setStep("pole")
    setSelectedPole(null)
    setSelectedCategoryId("")
    setSelectedSubcategoryId("")
    setSelectedLocationId("")
    setSelectedCourseId("")
    setSelectedHoleNumber(null)
    setSelectedLoop(null)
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

    if (!selectedPole || !selectedCategoryId || !selectedLocationId || !description) {
      toast({
        title: "Erreur",
        description: "Veuillez remplir tous les champs obligatoires",
        variant: "destructive",
      })
      return
    }

    const isSportif = selectedPole.toUpperCase() === "SPORTIF"

    setIsSubmitting(true)

    try {
      const supabase = createClient()

      // Parcours / trou uniquement pour le pôle SPORTIF
      const courseId: string | null = isSportif ? selectedCourseId || null : null
      const holeNumber: number | null = isSportif ? selectedHoleNumber : null
      const loop: "Aller" | "Retour" | null = isSportif
        ? (selectedLoop || (holeNumber ? (holeNumber > 9 ? "Retour" : "Aller") : null))
        : null
      // Le parcours peut être optionnel pour SPORTIF : nous utilisons ce qui est disponible sans bloquer l'utilisateur

      // Récupérer les informations du lieu sélectionné
      const selectedLocation = locations.find(l => l.id === selectedLocationId)
      if (!selectedLocation) {
        throw new Error("Lieu non trouvé")
      }

      // Upload de l'image si présente
      let photoUrl: string | null = null
      if (imageFile) {
        try {
          // Note: uploadImageToStorage attend une URL, on doit adapter pour File
          // Pour l'instant, on skip l'upload direct de fichier
          toast({
            title: "Information",
            description: "L'upload d'image directe sera disponible prochainement",
          })
        } catch (error) {
          clientLogger.error("new-incident-modal-dynamic uploadImage", error)
        }
      }

      // Créer l'incident avec les IDs dynamiques
      const { data: incident, error: insertError } = await supabase
        .from("incidents")
        .insert({
          club_id: clubId,
          course_id: courseId,
          hole_number: isSportif ? (holeNumber ?? null) : null,
          loop,
          category_id: selectedCategoryId,
          subcategory_id: selectedSubcategoryId || null,
          location_id: selectedLocationId,
          category: selectedCategory?.name || "Autre",
          description,
          priority,
          status: "OPEN",
          reported_by: "manual",
          photo_url: photoUrl,
          pole: selectedPole || selectedCategory?.pole || null,
          location: selectedLocation.name,
          ticket_code: null, // laisser le trigger générer pour tous les pôles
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
      handleBack()
      setDescription("")
      setPriority("Medium")
      setImageFile(null)
      setImagePreview(null)
      setSelectedHoleNumber(null)
      setSelectedLoop(null)

      onSuccess?.(incident)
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

  const selectedCategory = categories.find(c => c.id === selectedCategoryId)
  const selectedSubcategory = subcategories.find(s => s.id === selectedSubcategoryId)
  const selectedLocation = locations.find(l => l.id === selectedLocationId)
  const selectedCourse = courses.find((c) => c.id === selectedCourseId)
  const holeOptions = selectedCourse ? Array.from({ length: selectedCourse.hole_count }, (_, i) => i + 1) : []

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
              className="space-y-5"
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

              {/* Parcours (uniquement pour SPORTIF) */}
              {selectedPole === "SPORTIF" && (
                <div className="space-y-2">
                  <Label htmlFor="course" className="text-sm font-medium text-slate-700">
                    Parcours <span className="text-red-500">*</span>
                  </Label>
                  <Select value={selectedCourseId} onValueChange={setSelectedCourseId}>
                    <SelectTrigger id="course" className="w-full">
                      <SelectValue placeholder="Sélectionnez un parcours">
                        {courses.find(c => c.id === selectedCourseId)?.name || "Sélectionnez un parcours"}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      {courses.map((course) => (
                        <SelectItem key={course.id} value={course.id}>
                          {course.name} ({course.hole_count} trous)
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {selectedPole === "SPORTIF" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="hole" className="text-sm font-medium text-slate-700">
                      Trou <span className="text-red-500">*</span>
                    </Label>
                    <Select
                      value={selectedHoleNumber ? selectedHoleNumber.toString() : ""}
                      onValueChange={(value) => {
                        const hole = value ? parseInt(value) : null
                        setSelectedHoleNumber(hole)
                        setSelectedLoop(hole ? (hole > 9 ? "Retour" : "Aller") : null)
                      }}
                      disabled={holeOptions.length === 0}
                    >
                      <SelectTrigger id="hole" className="w-full">
                        <SelectValue placeholder={holeOptions.length ? "Sélectionnez un trou" : "Choisissez un lieu"}>
                          {selectedHoleNumber ? `Trou ${selectedHoleNumber}` : holeOptions.length ? "Sélectionnez un trou" : "Choisissez un lieu"}
                        </SelectValue>
                      </SelectTrigger>
                      <SelectContent>
                        {holeOptions.length === 0 ? (
                          <SelectItem value="" disabled>
                            Ajoutez un parcours ou un lieu
                          </SelectItem>
                        ) : (
                          holeOptions.map((hole) => (
                            <SelectItem key={hole} value={hole.toString()}>
                              Trou {hole}
                            </SelectItem>
                          ))
                        )}
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="loop" className="text-sm font-medium text-slate-700">
                      Boucle
                    </Label>
                    <Select
                      value={selectedLoop || ""}
                      onValueChange={(value) => setSelectedLoop((value as "Aller" | "Retour") || null)}
                    >
                      <SelectTrigger id="loop" className="w-full">
                        <SelectValue placeholder="Aller ou Retour" />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="Aller">Aller</SelectItem>
                        <SelectItem value="Retour">Retour</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                </div>
              )}

              {/* Catégorie */}
              <div className="space-y-2">
                <Label htmlFor="category" className="text-sm font-medium text-slate-700">
                  Catégorie <span className="text-red-500">*</span>
                </Label>
                <Select 
                  value={selectedCategoryId} 
                  onValueChange={setSelectedCategoryId}
                  disabled={loadingCategories || categories.length === 0}
                >
                  <SelectTrigger id="category" className="w-full">
                    <SelectValue placeholder={loadingCategories ? "Chargement..." : "Sélectionnez une catégorie"}>
                      {selectedCategory?.name || (loadingCategories ? "Chargement..." : "Sélectionnez une catégorie")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((category) => (
                      <SelectItem key={category.id} value={category.id}>
                        {category.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {/* Sous-catégorie (optionnel) */}
              {selectedCategoryId && subcategories.length > 0 && (
                <div className="space-y-2">
                  <Label htmlFor="subcategory" className="text-sm font-medium text-slate-700">
                    Sous-catégorie
                  </Label>
                  <Select 
                    value={selectedSubcategoryId} 
                    onValueChange={setSelectedSubcategoryId}
                    disabled={loadingSubcategories}
                  >
                    <SelectTrigger id="subcategory" className="w-full">
                      <SelectValue placeholder={loadingSubcategories ? "Chargement..." : "Sélectionnez une sous-catégorie (optionnel)"}>
                        {selectedSubcategory?.name || (loadingSubcategories ? "Chargement..." : "Sélectionnez une sous-catégorie (optionnel)")}
                      </SelectValue>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="">Aucune</SelectItem>
                      {subcategories.map((subcat) => (
                        <SelectItem key={subcat.id} value={subcat.id}>
                          {subcat.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}

              {/* Lieu */}
              <div className="space-y-2">
                <Label htmlFor="location" className="text-sm font-medium text-slate-700">
                  Lieu <span className="text-red-500">*</span>
                </Label>
                <Select 
                  value={selectedLocationId} 
                  onValueChange={setSelectedLocationId}
                  disabled={!selectedSubcategoryId || loadingLocations || locations.length === 0}
                >
                  <SelectTrigger id="location" className="w-full">
                    <SelectValue placeholder={loadingLocations ? "Chargement..." : "Sélectionnez un lieu"}>
                      {selectedLocation?.name || (loadingLocations ? "Chargement..." : "Sélectionnez un lieu")}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {locations.map((location) => (
                      <SelectItem key={location.id} value={location.id}>
                        <div className="flex items-center gap-2">
                          <MapPin className="h-4 w-4 text-slate-400" />
                          {location.name}
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {selectedSubcategoryId && locations.length === 0 && !loadingLocations && (
                  <p className="text-xs text-amber-600 mt-1">
                    Aucun lieu disponible pour cette sous-catégorie. Veuillez en créer un dans la configuration.
                  </p>
                )}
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
              <div className="flex justify-end gap-3 pt-4 border-t border-slate-200">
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
