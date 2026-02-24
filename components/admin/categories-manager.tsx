"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Plus, Edit, Trash2, Tag } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Category, Pole, Priority } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"

interface CategoriesManagerProps {
  clubId: string
}

export function CategoriesManager({ clubId }: CategoriesManagerProps) {
  const [categories, setCategories] = useState<Category[]>([])
  const [poles, setPoles] = useState<Pole[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingCat, setEditingCat] = useState<Category | null>(null)
  const [formData, setFormData] = useState<{
    pole_id: string
    name: string
    description: string
    default_priority: Priority | ""
  }>({
    pole_id: "",
    name: "",
    description: "",
    default_priority: "",
  })
  const { toast } = useToast()

  useEffect(() => {
    fetchData()
    
    const supabase = createClient()
    const channelCategories = supabase
      .channel("categories-changes")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "categories",
        filter: `club_id=eq.${clubId}`,
      }, () => {
        fetchCategories()
      })
      .subscribe()

    const channelPoles = supabase
      .channel("poles-changes")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "poles",
        filter: `club_id=eq.${clubId}`,
      }, () => {
        fetchPoles()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channelCategories)
      supabase.removeChannel(channelPoles)
    }
  }, [clubId])

  // Préselectionner un pôle dès qu'il est chargé
  useEffect(() => {
    if (poles.length > 0 && !formData.pole_id) {
      setFormData((prev) => ({ ...prev, pole_id: poles[0].id }))
    }
  }, [poles, formData.pole_id])

  const fetchData = async () => {
    await Promise.all([
      fetchCategories(),
      fetchPoles(),
    ])
  }

  const fetchPoles = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("poles")
        .select("*")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("display_order")
        .order("name")

      if (error) throw error
      setPoles(data || [])
      
      // Sélectionner le premier pôle par défaut si aucun n'est sélectionné
      if (data && data.length > 0 && !formData.pole_id) {
        setFormData({ ...formData, pole_id: data[0].id })
      }
    } catch (error) {
      clientLogger.error("categories-manager fetchPoles", error)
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
        .order("display_order")
        .order("name")

      if (error) throw error
      setCategories(data || [])
    } catch (error) {
      clientLogger.error("categories-manager fetchCategories", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les catégories",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    if (!formData.pole_id) {
      toast({
        title: "Pôle requis",
        description: "Sélectionnez un pôle avant de créer la catégorie.",
        variant: "destructive",
      })
      return
    }

    try {
      const supabase = createClient()
      const selectedPole = poles.find((p) => p.id === formData.pole_id)
      const legacyPole = selectedPole?.name || null
      
      if (editingCat) {
        const { error } = await supabase
          .from("categories")
          .update({
            pole_id: formData.pole_id,
            pole: legacyPole, // compat colonne legacy si contrainte NOT NULL
            name: formData.name,
            description: formData.description || null,
            default_priority: formData.default_priority || null,
          })
          .eq("id", editingCat.id)

        if (error) throw error
        await fetchCategories()
        
        toast({
          title: "Succès",
          description: "Catégorie mise à jour",
        })
      } else {
        const { error } = await supabase
          .from("categories")
          .insert({
            club_id: clubId,
            pole_id: formData.pole_id,
            pole: legacyPole, // compat colonne legacy si contrainte NOT NULL
            name: formData.name,
            description: formData.description || null,
            default_priority: formData.default_priority || null,
          })

        if (error) throw error
        await fetchCategories()
        
        toast({
          title: "Succès",
          description: "Catégorie créée",
        })
      }

      setIsDialogOpen(false)
      const firstPoleId = poles.length > 0 ? poles[0].id : ""
      setFormData({
        pole_id: firstPoleId,
        name: "",
        description: "",
        default_priority: "",
      })
      setEditingCat(null)
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'enregistrement",
        variant: "destructive",
      })
    }
  }

  const handleEdit = (cat: Category) => {
    setEditingCat(cat)
    setFormData({
      pole_id: cat.pole_id || "",
      name: cat.name,
      description: cat.description || "",
      default_priority: cat.default_priority || "",
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (id: string) => {
    try {
      const supabase = createClient()

      const { data: subcats } = await supabase
        .from("subcategories")
        .select("id")
        .eq("category_id", id)
        .eq("club_id", clubId)
        .eq("is_active", true)

      const subcatIds = subcats?.map((s) => s.id) || []

      const { data: locs } =
        subcatIds.length > 0
          ? await supabase
              .from("locations")
              .select("id")
              .in("subcategory_id", subcatIds)
              .eq("club_id", clubId)
              .eq("is_active", true)
          : { data: [] }

      const confirmMessage = `Supprimer cette catégorie désactivera ${subcatIds.length} sous-catégorie(s) et ${locs?.length || 0} lieu(x). Confirmez-vous ?`
      if (!confirm(confirmMessage)) return

      if (locs && locs.length > 0) {
        const locIds = locs.map((l) => l.id)
        await supabase
          .from("locations")
          .update({ is_active: false })
          .in("id", locIds)
      }

      if (subcatIds.length > 0) {
        await supabase
          .from("subcategories")
          .update({ is_active: false })
          .in("id", subcatIds)
      }

      const { error } = await supabase
        .from("categories")
        .update({ is_active: false })
        .eq("id", id)

      if (error) throw error
      setCategories((prev) => prev.filter((cat) => cat.id !== id))
      await fetchCategories()
      
      toast({
        title: "Succès",
        description: "Catégorie et éléments liés désactivés",
      })
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la suppression",
        variant: "destructive",
      })
    }
  }

  // Grouper les catégories par pôle
  const categoriesByPole = categories.reduce((acc, cat) => {
    const poleId = cat.pole_id || "unknown"
    if (!acc[poleId]) acc[poleId] = []
    acc[poleId].push(cat)
    return acc
  }, {} as Record<string, Category[]>)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1A3A32]">Catégories</h2>
          <p className="text-sm text-slate-600 mt-1">
            Gérez les catégories par pôle
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingCat(null)
            const firstPoleId = poles.length > 0 ? poles[0].id : ""
            setFormData({
              pole_id: firstPoleId,
              name: "",
              description: "",
              default_priority: "",
            })
          }
        }}>
          <DialogTrigger asChild>
            <Button
              className="bg-[#1A3A32] hover:bg-[#1A3A32]/90 text-white"
              disabled={poles.length === 0}
            >
              <Plus className="h-4 w-4 mr-2" />
              Ajouter une catégorie
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingCat ? "Modifier la catégorie" : "Nouvelle catégorie"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="pole_id">Pôle *</Label>
                <Select
                  value={formData.pole_id}
                  onValueChange={(value) => setFormData({ ...formData, pole_id: value })}
                disabled={poles.length === 0}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder={poles.length === 0 ? "Aucun pôle disponible" : "Sélectionnez un pôle"} />
                  </SelectTrigger>
                  <SelectContent>
                    {poles.map((pole) => (
                      <SelectItem key={pole.id} value={pole.id}>
                        {pole.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {poles.length === 0 && (
                  <p className="text-xs text-slate-500 mt-1">
                    Créez d'abord un pôle dans la section Pôles
                  </p>
                )}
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
                <Label htmlFor="description">Description</Label>
                <Textarea
                  id="description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                  className="mt-1"
                />
              </div>
              <div>
                <Label htmlFor="default_priority">Priorité par défaut</Label>
                <Select
                  value={formData.default_priority || "none"}
                  onValueChange={(value) => setFormData({ ...formData, default_priority: value === "none" ? "" : value as Priority })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Aucune" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucune</SelectItem>
                    <SelectItem value="Low">Basse</SelectItem>
                    <SelectItem value="Medium">Moyenne</SelectItem>
                    <SelectItem value="High">Haute</SelectItem>
                    <SelectItem value="Critical">Critique</SelectItem>
                  </SelectContent>
                </Select>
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
                  {editingCat ? "Modifier" : "Créer"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* List by Pole */}
      {loading ? (
        <div className="space-y-6">
          {Array.from({ length: 4 }).map((_, i) => (
            <Skeleton key={i} className="h-48" />
          ))}
        </div>
      ) : Object.keys(categoriesByPole).length === 0 ? (
        <div className="text-center py-12 bg-slate-50 rounded-lg border border-slate-200">
          <Tag className="h-12 w-12 text-slate-400 mx-auto mb-4" />
          <p className="text-slate-600">Aucune catégorie</p>
        </div>
      ) : (
        <div className="space-y-6">
          {poles.map((pole) => {
            const poleCats = categoriesByPole[pole.id] || []
            if (poleCats.length === 0) return null

            return (
              <div key={pole.id} className="bg-white rounded-lg border border-slate-200 p-6">
                <h3 className="text-lg font-semibold text-[#1A3A32] mb-4">
                  {pole.label}
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {poleCats.map((cat) => (
                    <motion.div
                      key={cat.id}
                      initial={{ opacity: 0, y: 20 }}
                      animate={{ opacity: 1, y: 0 }}
                      className="p-4 border border-slate-200 rounded-lg hover:shadow-md transition-shadow"
                    >
                      <div className="flex items-start justify-between mb-2">
                        <h4 className="font-medium text-slate-900">{cat.name}</h4>
                        <div className="flex gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleEdit(cat)}
                          >
                            <Edit className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleDelete(cat.id)}
                          >
                            <Trash2 className="h-4 w-4 text-red-600" />
                          </Button>
                        </div>
                      </div>
                      {cat.description && (
                        <p className="text-sm text-slate-600 mb-2">{cat.description}</p>
                      )}
                      {cat.default_priority && (
                        <span className="inline-block text-xs px-2 py-1 bg-slate-100 text-slate-700 rounded">
                          Priorité: {cat.default_priority}
                        </span>
                      )}
                    </motion.div>
                  ))}
                </div>
              </div>
            )
          })}
        </div>
      )}
    </div>
  )
}
