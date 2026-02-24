"use client"

import { useState, useEffect } from "react"
import { motion } from "framer-motion"
import { Plus, Edit, Trash2, Building2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Department } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"

const clubId = "00000000-0000-0000-0000-000000000001"

export function DepartmentsManager() {
  const [departments, setDepartments] = useState<Department[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingDept, setEditingDept] = useState<Department | null>(null)
  const [formData, setFormData] = useState({ name: "", description: "" })
  const { toast } = useToast()

  useEffect(() => {
    fetchDepartments()
    
    const supabase = createClient()
    const channel = supabase
      .channel("departments-changes")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "departments",
        filter: `club_id=eq.${clubId}`,
      }, () => {
        fetchDepartments()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [])

  const fetchDepartments = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("departments")
        .select("*")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("name")

      if (error) throw error
      setDepartments(data || [])
    } catch (error) {
      clientLogger.error("departments-manager fetchDepartments", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les départements",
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
      
      if (editingDept) {
        const { error } = await supabase
          .from("departments")
          .update({
            name: formData.name,
            description: formData.description || null,
          })
          .eq("id", editingDept.id)

        if (error) throw error
        await fetchDepartments()
        
        toast({
          title: "Succès",
          description: "Département mis à jour",
        })
      } else {
        const { error } = await supabase
          .from("departments")
          .insert({
            club_id: clubId,
            name: formData.name,
            description: formData.description || null,
          })

        if (error) throw error
        await fetchDepartments()
        
        toast({
          title: "Succès",
          description: "Département créé",
        })
      }

      setIsDialogOpen(false)
      setFormData({ name: "", description: "" })
      setEditingDept(null)
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'enregistrement",
        variant: "destructive",
      })
    }
  }

  const handleEdit = (dept: Department) => {
    setEditingDept(dept)
    setFormData({ name: dept.name, description: dept.description || "" })
    setIsDialogOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce département ?")) return

    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("departments")
        .update({ is_active: false })
        .eq("id", id)

      if (error) throw error
      setDepartments((prev) => prev.filter((dept) => dept.id !== id))
      await fetchDepartments()
      
      toast({
        title: "Succès",
        description: "Département supprimé",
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
          <h2 className="text-xl font-semibold text-[#1A3A32]">Départements</h2>
          <p className="text-sm text-slate-600 mt-1">
            Gérez les départements de l'organisation
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) {
            setEditingDept(null)
            setFormData({ name: "", description: "" })
          }
        }}>
          <DialogTrigger asChild>
            <Button className="bg-[#1A3A32] hover:bg-[#1A3A32]/90 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un département
            </Button>
          </DialogTrigger>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>
                {editingDept ? "Modifier le département" : "Nouveau département"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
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
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setIsDialogOpen(false)}
                >
                  Annuler
                </Button>
                <Button type="submit" className="bg-[#1A3A32] hover:bg-[#1A3A32]/90">
                  {editingDept ? "Modifier" : "Créer"}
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
      ) : departments.length === 0 ? (
        <div className="text-center py-12 bg-slate-50 rounded-lg border border-slate-200">
          <Building2 className="h-12 w-12 text-slate-400 mx-auto mb-4" />
          <p className="text-slate-600">Aucun département</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {departments.map((dept) => (
            <motion.div
              key={dept.id}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-white rounded-lg border border-slate-200 p-4 hover:shadow-md transition-shadow"
            >
              <div className="flex items-start justify-between mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-lg bg-[#1A3A32]/10">
                    <Building2 className="h-5 w-5 text-[#1A3A32]" />
                  </div>
                  <h3 className="font-semibold text-slate-900">{dept.name}</h3>
                </div>
                <div className="flex gap-1">
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleEdit(dept)}
                  >
                    <Edit className="h-4 w-4" />
                  </Button>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => handleDelete(dept.id)}
                  >
                    <Trash2 className="h-4 w-4 text-red-600" />
                  </Button>
                </div>
              </div>
              {dept.description && (
                <p className="text-sm text-slate-600">{dept.description}</p>
              )}
            </motion.div>
          ))}
        </div>
      )}
    </div>
  )
}
