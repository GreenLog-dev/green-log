"use client"

import { useEffect, useRef, useState } from "react"
import { motion } from "framer-motion"
import { Plus, Edit, Trash2, MapPin, QrCode, Copy, Printer } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Location, LocationTag } from "@/lib/types"
import { Category, Subcategory } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"
import { QRCodeCanvas } from "qrcode.react"


interface LocationsManagerProps {
  clubId: string
}

export function LocationsManager({ clubId }: LocationsManagerProps) {
  const [locations, setLocations] = useState<Location[]>([])
  const [categories, setCategories] = useState<Category[]>([])
  const [subcategories, setSubcategories] = useState<Subcategory[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingLoc, setEditingLoc] = useState<Location | null>(null)
  const [selectedCategoryId, setSelectedCategoryId] = useState<string>("")
  const [formData, setFormData] = useState<{
    subcategory_id: string
    name: string
    code: string
    description: string
    tag: LocationTag | ""
  }>({
    subcategory_id: "",
    name: "",
    code: "",
    description: "",
    tag: "",
  })
  const { toast } = useToast()
  const [qrLocation, setQrLocation] = useState<Location | null>(null)
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null)

  useEffect(() => {
    fetchData()
    
    const supabase = createClient()
    const channel = supabase
      .channel("locations-changes")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "locations",
        filter: `club_id=eq.${clubId}`,
      }, () => {
        fetchLocations()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [clubId])

  useEffect(() => {
    setFormData((prev) => ({ ...prev, subcategory_id: "" }))
  }, [selectedCategoryId])

  // Pré-sélectionner la première sous-catégorie dispo pour éviter les insertions vides
  useEffect(() => {
    const scopedSubcats = selectedCategoryId
      ? subcategories.filter((s) => s.category_id === selectedCategoryId)
      : subcategories
    if (scopedSubcats.length > 0 && !formData.subcategory_id) {
      setFormData((prev) => ({ ...prev, subcategory_id: scopedSubcats[0].id }))
    }
  }, [subcategories, formData.subcategory_id, selectedCategoryId])

  const fetchData = async () => {
    await Promise.all([
      fetchLocations(),
      fetchCategories(),
      fetchSubcategories(),
    ])
    setLoading(false)
  }

  const fetchLocations = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("locations")
        .select("*")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("name")

      if (error) throw error
      setLocations(data || [])
    } catch (error) {
      clientLogger.error("locations-manager fetchLocations", error)
    }
  }

  const fetchCategories = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("categories")
        .select("*")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("pole")
        .order("name")

      if (error) throw error
      setCategories(data || [])
    } catch (error) {
      clientLogger.error("locations-manager fetchCategories", error)
    }
  }

  const fetchSubcategories = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("subcategories")
        .select("*")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("name")

      if (error) throw error
      setSubcategories(data || [])
    } catch (error) {
      clientLogger.error("locations-manager fetchSubcategories", error)
    }
  }

  const ensureSubcategory = async (categoryId: string): Promise<string> => {
    // Si déjà sélectionné, on le renvoie
    if (formData.subcategory_id) return formData.subcategory_id

    const supabase = createClient()
    const { data, error } = await supabase
      .from("subcategories")
      .insert({
        club_id: clubId,
        category_id: categoryId,
        name: "Générique",
        description: null,
        display_order: 0,
      })
      .select()
      .single()

    if (error || !data) {
      throw new Error(error?.message || "Impossible de créer une sous-catégorie par défaut")
    }

    setSubcategories((prev) => [...prev, data])
    setFormData((prev) => ({ ...prev, subcategory_id: data.id }))
    return data.id
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedName = formData.name.trim()
    const trimmedCategoryId = selectedCategoryId.trim()
    const trimmedSubcategoryId = formData.subcategory_id.trim()
    const trimmedDescription = formData.description.trim()

    if (!trimmedCategoryId) {
      toast({
        title: "Catégorie requise",
        description: "Choisissez une catégorie avant d'enregistrer le lieu.",
        variant: "destructive",
      })
      return
    }

    if (!trimmedName) {
      toast({
        title: "Nom requis",
        description: "Saisissez un nom de lieu avant d'enregistrer.",
        variant: "destructive",
      })
      return
    }

    let effectiveSubcategoryId = trimmedSubcategoryId

    if (!effectiveSubcategoryId) {
      try {
        effectiveSubcategoryId = await ensureSubcategory(trimmedCategoryId)
      } catch (error: any) {
        toast({
          title: "Erreur",
          description: error?.message || "Impossible de créer la sous-catégorie.",
          variant: "destructive",
        })
        return
      }
    }

    if (!effectiveSubcategoryId) {
      toast({
        title: "Sous-catégorie requise",
        description: "Choisissez une sous-catégorie avant d'enregistrer le lieu.",
        variant: "destructive",
      })
      return
    }

    try {
      const supabase = createClient()
      
      if (editingLoc) {
        const userCode = formData.code.trim().toUpperCase()
        const finalCode = userCode || editingLoc.code || crypto.randomUUID()
        const payload = {
          subcategory_id: effectiveSubcategoryId,
          name: trimmedName,
          code: finalCode,
          description: trimmedDescription || null,
          tag: formData.tag || null,
        }

        const { error } = await supabase
          .from("locations")
          .update(payload)
          .eq("id", editingLoc.id)

        if (error) throw error
        setLocations((prev) => prev.map((loc) => loc.id === editingLoc.id ? { ...loc, ...payload } : loc))
        await fetchLocations()
        
        toast({
          title: "Succès",
          description: "Lieu mis à jour",
        })
      } else {
        // Générer un UUID unique pour le QR code
        const uuidCode = crypto.randomUUID()
        const userCode = formData.code.trim().toUpperCase()
        const finalCode = userCode || uuidCode

        const payload = {
          club_id: clubId,
          subcategory_id: effectiveSubcategoryId,
          name: trimmedName,
          code: finalCode,
          description: trimmedDescription || null,
          tag: formData.tag || null,
        }

        const { data: newLocation, error } = await supabase
          .from("locations")
          .insert(payload)
          .select()
          .single()

        if (error) throw error
        if (newLocation) {
          setLocations((prev) => [newLocation, ...prev])
        }
        await fetchLocations()
        
        toast({
          title: "Succès",
          description: `Lieu créé avec le code: ${finalCode}`,
        })
      }

      setIsDialogOpen(false)
      resetForm()
    } catch (error: any) {
      clientLogger.error("locations-manager handleSubmit", error)
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'enregistrement",
        variant: "destructive",
      })
    }
  }

  const resetForm = () => {
    setFormData({
      subcategory_id: "",
      name: "",
      code: "",
      description: "",
      tag: "",
    })
    setEditingLoc(null)
    setSelectedCategoryId("")
  }

  const handleEdit = async (loc: Location) => {
    // Récupérer la sous-catégorie pour obtenir la catégorie parente
    const supabase = createClient()
    const { data: subcat } = await supabase
      .from("subcategories")
      .select("category_id")
      .eq("id", loc.subcategory_id)
      .single()

    if (subcat) {
      setSelectedCategoryId(subcat.category_id)
      await fetchSubcategories()
    }

    setEditingLoc(loc)
    setFormData({
      subcategory_id: loc.subcategory_id,
      name: loc.name,
      code: loc.code,
      description: loc.description || "",
      tag: loc.tag || "",
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce lieu ?")) return

    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("locations")
        .update({ is_active: false })
        .eq("id", id)

      if (error) throw error
      setLocations((prev) => prev.filter((loc) => loc.id !== id))
      await fetchLocations()
      
      toast({
        title: "Succès",
        description: "Lieu supprimé",
      })
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la suppression",
        variant: "destructive",
      })
    }
  }

  const getPoleForLocation = (loc: Location) => {
    const subcat = subcategories.find((s) => s.id === loc.subcategory_id)
    const category = subcat ? categories.find((c) => c.id === subcat.category_id) : null
    return category?.pole || ""
  }

  const getReportUrl = (loc: Location) => {
    const origin = typeof window !== "undefined" ? window.location.origin : ""
    const pole = getPoleForLocation(loc)
    const query = [
      pole ? `pole=${encodeURIComponent(pole)}` : "",
      `location=${encodeURIComponent(loc.name)}`,
    ]
      .filter(Boolean)
      .join("&")
    return `${origin}/report/${loc.code}${query ? `?${query}` : ""}`
  }

  const handleCopyLink = async () => {
    if (!qrLocation) return
    try {
      await navigator.clipboard.writeText(getReportUrl(qrLocation))
      toast({
        title: "Lien copié",
        description: "Le lien du QR code est dans le presse-papiers.",
      })
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de copier le lien.",
        variant: "destructive",
      })
    }
  }

  const handlePrintQr = () => {
    if (!qrLocation || !qrCanvasRef.current) return
    const dataUrl = qrCanvasRef.current.toDataURL("image/png")
    const popup = window.open("", "PRINT", "height=620,width=420")
    if (!popup) return
    popup.document.write(`
      <html>
        <head>
          <title>QR - ${qrLocation.name}</title>
          <style>
            body { display:flex; flex-direction:column; align-items:center; justify-content:center; font-family:Inter, sans-serif; padding:24px; }
            img { width:260px; height:260px; }
            p { margin-top:12px; color:#0f172a; font-size:14px; word-break:break-all; text-align:center; }
          </style>
        </head>
        <body>
          <img src="${dataUrl}" alt="QR ${qrLocation.name}" />
          <p>${getReportUrl(qrLocation)}</p>
        </body>
      </html>
    `)
    popup.document.close()
    popup.focus()
    popup.print()
    popup.close()
  }

  // Grouper les lieux par catégorie
  const locationsWithCategory = locations.map(loc => {
    const subcat = subcategories.find(s => s.id === loc.subcategory_id)
    const cat = categories.find(c => c.id === subcat?.category_id)
    return { ...loc, category: cat, subcategory: subcat }
  })

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1A3A32]">Lieux & Équipements</h2>
          <p className="text-sm text-slate-600 mt-1">
            Gérez les lieux avec codes QR uniques
          </p>
        </div>
        <Dialog
          open={isDialogOpen}
          onOpenChange={(open) => {
            setIsDialogOpen((prev) => {
              // Important: ne reset que sur transition open -> closed
              if (prev && !open) resetForm()
              return open
            })
          }}
        >
          <DialogTrigger asChild>
            <Button className="bg-[#1A3A32] hover:bg-[#1A3A32]/90 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un lieu
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingLoc ? "Modifier le lieu" : "Nouveau lieu"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="category">Catégorie *</Label>
                <Select value={selectedCategoryId} onValueChange={setSelectedCategoryId}>
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Sélectionnez une catégorie" />
                  </SelectTrigger>
                  <SelectContent>
                    {categories.map((cat) => (
                      <SelectItem key={cat.id} value={cat.id}>
                        {cat.pole} - {cat.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="name">Nom *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="code">Code unique (pour QR code)</Label>
                <div className="flex items-center gap-2 mt-1">
                  <Input
                    id="code"
                    value={formData.code}
                    onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                    placeholder="Laissez vide pour générer automatiquement"
                  />
                  <QrCode className="h-5 w-5 text-slate-400" />
                </div>
                <p className="text-xs text-slate-500 mt-1">
                  {editingLoc 
                    ? "Le code existant sera conservé. Un nouvel identifiant sera généré automatiquement si vide."
                    : "Un identifiant UUID sera généré automatiquement si laissé vide."}
                </p>
              </div>
              <div>
                <Label htmlFor="tag">Tag</Label>
                <Select
                  value={formData.tag || "none"}
                  onValueChange={(value) => setFormData({ ...formData, tag: value === "none" ? "" : value as LocationTag })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Sélectionnez un tag" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    <SelectItem value="Interieur">Intérieur</SelectItem>
                    <SelectItem value="Exterieur">Extérieur</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="mt-1"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Annuler
                </Button>
                <Button type="submit" className="bg-[#1A3A32] hover:bg-[#1A3A32]/90">
                  {editingLoc ? "Modifier" : "Créer"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* List */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
      ) : locations.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 rounded-lg border border-slate-200">
          <MapPin className="h-12 w-12 text-slate-400 mx-auto mb-4" />
          <p className="text-slate-600">Aucun lieu</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {locationsWithCategory.map((loc) => (
            <motion.div
              key={loc.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-lg border border-slate-200 p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#1A3A32]/10">
                    <MapPin className="h-5 w-5 text-[#1A3A32]" />
                  </div>
                  <div>
                    <h3 className="font-semibold text-slate-900">{loc.name}</h3>
                    {loc.category && (
                      <p className="text-xs text-slate-500">{loc.category.name}</p>
                    )}
                  </div>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setQrLocation(loc)}
                  >
                    <QrCode className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(loc)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(loc.id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              </div>
              <div className="flex items-center gap-2 mb-2">
                <QrCode className="h-4 w-4 text-slate-400" />
                <code className="text-sm font-mono bg-slate-100 px-2 py-1 rounded text-[#1A3A32]">
                  {loc.code}
                </code>
              </div>
              {loc.tag && (
                <span className="inline-block text-xs px-2 py-1 bg-blue-100 text-blue-700 rounded">
                  {loc.tag}
                </span>
              )}
            </motion.div>
          ))}
        </div>
      )}

      <Dialog
        open={!!qrLocation}
        onOpenChange={(open) => {
          if (!open) setQrLocation(null)
        }}
      >
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>QR Code du lieu</DialogTitle>
          </DialogHeader>
          {qrLocation && (
            <div className="space-y-4">
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center">
                <QRCodeCanvas
                  value={getReportUrl(qrLocation)}
                  size={220}
                  includeMargin
                  ref={qrCanvasRef}
                />
                <p className="mt-3 text-sm font-semibold text-slate-800">
                  {qrLocation.name}
                </p>
                <code className="block text-xs text-slate-500 break-all mt-2">
                  {getReportUrl(qrLocation)}
                </code>
              </div>
              <div className="flex gap-2">
                <Button
                  className="flex-1 bg-[var(--brand-color)] text-white hover:opacity-90"
                  type="button"
                  onClick={handleCopyLink}
                >
                  <Copy className="h-4 w-4 mr-2" />
                  Copier le lien
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="flex-1"
                  onClick={handlePrintQr}
                >
                  <Printer className="h-4 w-4 mr-2" />
                  Imprimer
                </Button>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
