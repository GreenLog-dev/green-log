"use client"

import { useState, useEffect } from "react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { useToast } from "@/components/ui/use-toast"
import { Plus, Pencil, Trash2, Flag } from "lucide-react"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { createClient } from "@/lib/supabase/client"
import { Course } from "@/lib/types"

interface CoursesManagerProps {
  clubId: string
}

export function CoursesManager({ clubId }: CoursesManagerProps) {
  const [courses, setCourses] = useState<Course[]>([])
  const [poles, setPoles] = useState<{ id: string; name: string; label?: string }[]>([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingCourse, setEditingCourse] = useState<Course | null>(null)
  const [formData, setFormData] = useState({
    name: "",
    hole_count: 18,
    pole_id: "" as string,
    is_active: true,
  })
  const { toast } = useToast()

  useEffect(() => {
    fetchCourses()
    fetchPoles()
  }, [clubId])

  const fetchPoles = async () => {
    if (!clubId) return
    try {
      const supabase = createClient()
      const { data } = await supabase
        .from("poles")
        .select("id, name, label")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("display_order")
        .order("name")
      setPoles(data ?? [])
    } catch {
      setPoles([])
    }
  }

  const fetchCourses = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("courses")
        .select("*")
        .eq("club_id", clubId)
        .order("name", { ascending: true })

      if (error) throw error
      setCourses(data || [])
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors du chargement des parcours",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const resetForm = () => {
    setFormData({
      name: "",
      hole_count: 18,
      pole_id: "",
      is_active: true,
    })
    setEditingCourse(null)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()

    if (!formData.name.trim()) {
      toast({
        title: "Erreur",
        description: "Le nom du parcours est requis",
        variant: "destructive",
      })
      return
    }

    try {
      const supabase = createClient()

      if (editingCourse) {
        // Mise à jour
        const { error } = await supabase
          .from("courses")
          .update({
            name: formData.name,
            hole_count: formData.hole_count,
            pole_id: formData.pole_id || null,
            is_active: formData.is_active,
            updated_at: new Date().toISOString(),
          })
          .eq("id", editingCourse.id)

        if (error) throw error

        toast({
          title: "Succès",
          description: "Parcours mis à jour avec succès",
        })
      } else {
        // Création
        const { error } = await supabase
          .from("courses")
          .insert({
            club_id: clubId,
            name: formData.name,
            hole_count: formData.hole_count,
            pole_id: formData.pole_id || null,
            is_active: formData.is_active,
          })

        if (error) throw error

        toast({
          title: "Succès",
          description: "Parcours créé avec succès",
        })
      }

      resetForm()
      setIsDialogOpen(false)
      fetchCourses()
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'opération",
        variant: "destructive",
      })
    }
  }

  const handleEdit = (course: Course) => {
    setEditingCourse(course)
    setFormData({
      name: course.name,
      hole_count: course.hole_count,
      pole_id: (course as { pole_id?: string }).pole_id ?? "",
      is_active: course.is_active,
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (courseId: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce parcours ?")) {
      return
    }

    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("courses")
        .delete()
        .eq("id", courseId)

      if (error) throw error

      toast({
        title: "Succès",
        description: "Parcours supprimé avec succès",
      })

      fetchCourses()
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la suppression",
        variant: "destructive",
      })
    }
  }

  if (loading) {
    return <div className="text-center py-8 text-slate-500">Chargement...</div>
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#111827]">Parcours</h2>
          <p className="text-sm text-slate-600 mt-1">
            Gérez les parcours du domaine (9 ou 18 trous)
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) resetForm()
        }}>
          <DialogTrigger asChild>
            <Button className="bg-[#064e3b] hover:bg-[#064e3b]/90 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un parcours
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-md">
            <DialogHeader>
              <DialogTitle>
                {editingCourse ? "Modifier le parcours" : "Nouveau parcours"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <Label htmlFor="name">Nom du parcours *</Label>
                <Input
                  id="name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  placeholder="Ex: L'Océan, La Forêt, Le Magnolia"
                  className="mt-1"
                  required
                />
              </div>
              <div>
                <Label htmlFor="pole_id">Pôle associé</Label>
                <Select
                  value={formData.pole_id || "none"}
                  onValueChange={(v) => setFormData({ ...formData, pole_id: v === "none" ? "" : v })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Aucun (pas de parcours + trou dans le flux WhatsApp)" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    {poles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>{p.label || p.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <p className="text-xs text-slate-500 mt-1">Si défini, le flux WhatsApp proposera parcours + trou pour ce pôle</p>
              </div>
              <div>
                <Label htmlFor="hole_count">Nombre de trous *</Label>
                <select
                  id="hole_count"
                  value={formData.hole_count}
                  onChange={(e) => setFormData({ ...formData, hole_count: parseInt(e.target.value) })}
                  className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 mt-1"
                  required
                >
                  <option value={9}>9 trous</option>
                  <option value={18}>18 trous</option>
                </select>
              </div>
              <div className="flex items-center space-x-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={formData.is_active}
                  onChange={(e) => setFormData({ ...formData, is_active: e.target.checked })}
                  className="h-4 w-4 rounded border-gray-300"
                />
                <Label htmlFor="is_active" className="cursor-pointer">
                  Parcours actif
                </Label>
              </div>
              <div className="flex justify-end gap-3 pt-4">
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => {
                    setIsDialogOpen(false)
                    resetForm()
                  }}
                >
                  Annuler
                </Button>
                <Button type="submit" className="bg-[#064e3b] hover:bg-[#064e3b]/90 text-white">
                  {editingCourse ? "Modifier" : "Créer"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Liste des parcours */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB]">
            <tr>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Nom
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Trou(s)
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Pôle
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Statut
              </th>
              <th className="px-6 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">
                Actions
              </th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-[#E5E7EB]">
            {courses.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-6 py-8 text-center text-slate-500">
                  Aucun parcours créé
                </td>
              </tr>
            ) : (
              courses.map((course) => (
                <tr key={course.id} className="hover:bg-[#F9FAFB]">
                  <td className="px-6 py-4 whitespace-nowrap">
                    <div className="flex items-center gap-2">
                      <Flag className="h-4 w-4 text-[#064e3b]" />
                      <span className="text-sm font-medium text-[#111827]">{course.name}</span>
                    </div>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span className="text-sm text-slate-600">{course.hole_count} trous</span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap">
                    <span
                      className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                        course.is_active
                          ? "bg-emerald-100 text-emerald-700"
                          : "bg-slate-100 text-slate-600"
                      }`}
                    >
                      {course.is_active ? "Actif" : "Inactif"}
                    </span>
                  </td>
                  <td className="px-6 py-4 whitespace-nowrap text-sm font-medium">
                    <div className="flex items-center gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleEdit(course)}
                        className="h-8 w-8 p-0"
                      >
                        <Pencil className="h-4 w-4 text-slate-600" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => handleDelete(course.id)}
                        className="h-8 w-8 p-0 text-red-600 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
