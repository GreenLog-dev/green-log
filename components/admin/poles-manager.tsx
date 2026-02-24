"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Plus, Edit, Trash2, Flag, Building2, Wrench } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Pole } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"

// Mapping des icônes disponibles
const AVAILABLE_ICONS: Record<string, { label: string; Icon: React.ComponentType<{ className?: string }> }> = {
  Flag: { label: "Drapeau", Icon: Flag },
  Building2: { label: "Bâtiment", Icon: Building2 },
  Wrench: { label: "Clé", Icon: Wrench },
}

interface PolesManagerProps {
  clubId: string
  /** Prefill pour onboarding : pré-remplit le formulaire quand le dialog s'ouvre */
  prefill?: { name: string; label: string }
  /** Appelé quand le prefill a été utilisé */
  onPrefillUsed?: () => void
}

export function PolesManager({ clubId, prefill, onPrefillUsed }: PolesManagerProps) {
  const [poles, setPoles] = useState<Pole[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingPole, setEditingPole] = useState<Pole | null>(null)
  const [formData, setFormData] = useState<{
    name: string
    label: string
    icon: string
    description: string
    display_order: number
  }>({
    name: "",
    label: "",
    icon: "Flag",
    description: "",
    display_order: 0,
  })
  const { toast } = useToast()

  useEffect(() => {
    if (isDialogOpen && prefill && !editingPole) {
      const name = prefill.name.replace(/\s+/g, "_").replace(/-/g, "_").toUpperCase()
      setFormData((f) => ({ ...f, name, label: prefill.label }))
      onPrefillUsed?.()
    }
  }, [isDialogOpen, prefill, editingPole])

  useEffect(() => {
    fetchPoles()
    
    const supabase = createClient()
    const channel = supabase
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
      supabase.removeChannel(channel)
    }
  }, [clubId])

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
    } catch (error) {
      clientLogger.error("poles-manager fetchPoles", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les pôles",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const supabase = createClient()
      
      if (editingPole) {
        const { error } = await supabase
          .from("poles")
          .update({
            name: formData.name,
            label: formData.label,
            icon: formData.icon || null,
            description: formData.description || null,
            display_order: formData.display_order,
          })
          .eq("id", editingPole.id)

        if (error) throw error
        await fetchPoles()
        
        toast({
          title: "Succès",
          description: "Pôle mis à jour",
        })
      } else {
        const { error } = await supabase
          .from("poles")
          .insert({
            club_id: clubId,
            name: formData.name,
            label: formData.label,
            icon: formData.icon || null,
            description: formData.description || null,
            display_order: formData.display_order,
          })

        if (error) throw error
        await fetchPoles()
        
        toast({
          title: "Succès",
          description: "Pôle créé",
        })
      }

      setIsDialogOpen(false)
      setFormData({
        name: "",
        label: "",
        icon: "Flag",
        description: "",
        display_order: 0,
      })
      setEditingPole(null)
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'enregistrement",
        variant: "destructive",
      })
    }
  }

  const handleEdit = (pole: Pole) => {
    setEditingPole(pole)
    setFormData({
      name: pole.name,
      label: pole.label,
      icon: pole.icon || "Flag",
      description: pole.description || "",
      display_order: pole.display_order,
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (pole: Pole) => {
    try {
      const supabase = createClient()
      const { data: categories } = await supabase
        .from("categories")
        .select("id")
        .or(`pole_id.eq.${pole.id},pole.eq.${pole.name}`)
        .eq("club_id", clubId)
        .eq("is_active", true)

      const categoryIds = categories?.map((c) => c.id) || []

      const { data: subcats } =
        categoryIds.length > 0
          ? await supabase
              .from("subcategories")
              .select("id")
              .in("category_id", categoryIds)
              .eq("club_id", clubId)
              .eq("is_active", true)
          : { data: [] }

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

      const confirmMessage = `Supprimer le pôle "${pole.label}" désactivera ${categoryIds.length} catégories, ${subcatIds.length} sous-catégories et ${locs?.length || 0} lieux. Confirmez-vous ?`
      if (!confirm(confirmMessage)) return

      if (categoryIds.length > 0) {
        await supabase
          .from("categories")
          .update({ is_active: false })
          .in("id", categoryIds)
      }

      if (subcatIds.length > 0) {
        await supabase
          .from("subcategories")
          .update({ is_active: false })
          .in("id", subcatIds)
      }

      if (locs && locs.length > 0) {
        const locIds = locs.map((l) => l.id)
        await supabase
          .from("locations")
          .update({ is_active: false })
          .in("id", locIds)
      }

      const { error } = await supabase
        .from("poles")
        .update({ is_active: false })
        .eq("id", pole.id)

      if (error) throw error

      setPoles((prev) => prev.filter((p) => p.id !== pole.id))
      await fetchPoles()

      toast({
        title: "Succès",
        description: "Pôle et éléments associés désactivés",
      })
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la suppression",
        variant: "destructive",
      })
    }
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1A3A32]">Pôles</h2>
          <p className="text-sm text-slate-600 mt-1">
            Gérez les pôles de l'organisation. Les pôles apparaissent dans la sidebar.
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingPole(null)
            setFormData({
              name: "",
              label: "",
              icon: "Flag",
              description: "",
              display_order: 0,
            })
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-[#1A3A32] hover:bg-[#1A3A32]/90 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un pôle
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingPole ? "Modifier le pôle" : "Nouveau pôle"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Nom technique *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value.toUpperCase() })}
                  required
                  className="mt-1"
                  placeholder="ex: SPORTIF"
                />
                <p className="text-xs text-slate-500 mt-1">Nom technique unique (sans espaces, majuscules)</p>
              </div>
              <div>
                <Label htmlFor="label">Libellé d'affichage *</Label>
                <Input
                  id="label"
                  value={formData.label}
                  onChange={(e) => setFormData({ ...formData, label: e.target.value })}
                  required
                  className="mt-1"
                  placeholder="ex: Exploitation Terrain"
                />
              </div>
              <div>
                <Label htmlFor="icon">Icône</Label>
                <Select
                  value={formData.icon}
                  onValueChange={(value) => setFormData({ ...formData, icon: value })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {Object.entries(AVAILABLE_ICONS).map(([key, { label, Icon }]) => (
                      <SelectItem key={key} value={key}>
                        <div className="flex items-center gap-2">
                          <Icon className="h-4 w-4" />
                          <span>{label}</span>
                        </div>
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="display_order">Ordre d'affichage</Label>
                <Input
                  id="display_order"
                  type="number"
                  value={formData.display_order}
                  onChange={(e) => setFormData({ ...formData, display_order: parseInt(e.target.value) || 0 })}
                  className="mt-1"
                  min={0}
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
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Annuler
                </Button>
                <Button type="submit" className="bg-[#1A3A32] hover:bg-[#1A3A32]/90">
                  {editingPole ? "Modifier" : "Créer"}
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
      ) : poles.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 rounded-lg border border-slate-200">
          <Flag className="h-12 w-12 text-slate-400 mx-auto mb-4" />
          <p className="text-slate-600">Aucun pôle</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {poles.map((pole) => {
            const IconComponent = pole.icon && AVAILABLE_ICONS[pole.icon] 
              ? AVAILABLE_ICONS[pole.icon].Icon 
              : Flag
            
            return (
              <motion.div
                key={pole.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-white rounded-lg border border-slate-200 p-4 hover:shadow-md transition-shadow"
              >
                <div className="flex items-start justify-between mb-3">
                  <div className="flex items-center gap-3">
                    <div className="p-2 rounded-lg bg-[#1A3A32]/10">
                      <IconComponent className="h-5 w-5 text-[#1A3A32]" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-slate-900">{pole.label}</h3>
                      <p className="text-xs text-slate-500">{pole.name}</p>
                    </div>
                  </div>
                  <div className="flex gap-1">
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => handleEdit(pole)}
                    >
                      <Edit className="h-4 w-4" />
                    </Button>
                    <Button
                      variant="ghost"
                      size="sm"
                    onClick={() => handleDelete(pole)}
                    >
                      <Trash2 className="h-4 w-4 text-red-600" />
                    </Button>
                  </div>
                </div>
                {pole.description && (
                  <p className="text-sm text-slate-600 mb-2">{pole.description}</p>
                )}
                <span className="inline-block text-xs px-2 py-1 bg-slate-100 text-slate-700 rounded">
                  Ordre: {pole.display_order}
                </span>
              </motion.div>
            )
          })}
        </div>
      )}
    </div>
  )
}
