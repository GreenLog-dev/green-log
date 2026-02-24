"use client"

import { useState, useEffect } from "react"
import { Plus, Edit, Trash2, Users, FileText } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { useToast } from "@/components/ui/use-toast"
import { clientLogger } from "@/lib/logger-client"
import { createClient } from "@/lib/supabase/client"
import { Staff, StaffPole, StaffRoleType } from "@/lib/types"
import { Pole } from "@/lib/types"
import { Skeleton } from "@/components/ui/skeleton"

interface StaffManagerProps {
  clubId: string
}

export function StaffManager({ clubId }: StaffManagerProps) {
  const [staff, setStaff] = useState<Staff[]>([])
  const [poles, setPoles] = useState<Pole[]>([])
  const [tasksCount, setTasksCount] = useState<Record<string, number>>({})
  const [isLogsOpen, setIsLogsOpen] = useState(false)
  const [logsStaff, setLogsStaff] = useState<Staff | null>(null)
  const [logsLoading, setLogsLoading] = useState(false)
  const [logsError, setLogsError] = useState<string | null>(null)
  const [logsRows, setLogsRows] = useState<
    Array<{ at: string; action: string; ticket: string; place: string; message: string }>
  >([])
  const [loading, setLoading] = useState(true)
  const [isDialogOpen, setIsDialogOpen] = useState(false)
  const [editingMember, setEditingMember] = useState<Staff | null>(null)
  const [formData, setFormData] = useState<{
    first_name: string
    last_name: string
    email: string
    phone: string
    pole: StaffPole | ""
    pole_id?: string
    role: string
    role_type: StaffRoleType | ""
  }>({
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    pole: "",
    pole_id: "",
    role: "",
    role_type: "",
  })
  const { toast } = useToast()

  useEffect(() => {
    fetchData()
    
    const supabase = createClient()
    
    // Channel pour les changements de staff
    const staffChannel = supabase
      .channel("staff-changes")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "staff",
        filter: `club_id=eq.${clubId}`,
      }, () => {
        fetchStaff()
      })
      .subscribe()

    // Channel pour les changements d'incidents (compteurs temps réel)
    const incidentsChannel = supabase
      .channel("incidents-changes-workload")
      .on("postgres_changes", {
        event: "*",
        schema: "public",
        table: "incidents",
        filter: `club_id=eq.${clubId}`,
      }, () => {
        // Rafraîchir les compteurs de tâches en temps réel
        fetchWorkload()
      })
      .subscribe()

    return () => {
      supabase.removeChannel(staffChannel)
      supabase.removeChannel(incidentsChannel)
    }
  }, [clubId])

  useEffect(() => {
    fetchWorkload()
  }, [staff])

  const fetchData = async () => {
    await Promise.all([
      fetchStaff(),
      fetchPoles(),
    ])
    setLoading(false)
  }

  const fetchStaff = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("staff")
        .select("*")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("last_name")
        .order("first_name")

      if (error) throw error
      setStaff(data || [])
      await fetchWorkload(data || [])
    } catch (error) {
      clientLogger.error("staff-manager fetchStaff", error)
      toast({
        title: "Erreur",
        description: "Impossible de charger les membres du staff",
        variant: "destructive",
      })
    }
  }

  const fetchWorkload = async (list?: Staff[]) => {
    try {
      const supabase = createClient()
      const source = list || staff
      const staffIds = source.map((s) => s.id).filter(Boolean)
      if (staffIds.length === 0) {
        setTasksCount({})
        return
      }
      // Compter uniquement les incidents IN_PROGRESS assignés directement à chaque staff
      const { data } = await supabase
        .from("incidents")
        .select("assigned_to, status, is_active")
        .eq("club_id", clubId)
        .in("status", ["IN_PROGRESS"])
        .eq("is_active", true)
        .in("assigned_to", staffIds)

      const counts: Record<string, number> = {}
      // Initialiser tous les compteurs à 0
      source.forEach((member) => {
        counts[member.id] = 0
      })
      
      // Compter uniquement les tâches directement assignées (assigned_to == staff_id)
      data?.forEach((inc) => {
        const assigned = inc.assigned_to as string | null
        if (assigned && counts[assigned] !== undefined) {
          counts[assigned] = (counts[assigned] || 0) + 1
        }
      })
      setTasksCount(counts)
    } catch (error) {
      clientLogger.error("staff-manager fetchWorkload", error)
    }
  }

  const fetchPoles = async () => {
    try {
      const supabase = createClient()
      const { data, error } = await supabase
        .from("poles")
        .select("*")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .order("display_order", { ascending: true })
        .order("name", { ascending: true })
      if (error) throw error
      setPoles(data || [])
    } catch (error) {
      clientLogger.error("staff-manager fetchPoles", error)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    
    try {
      const supabase = createClient()
      
      if (editingMember) {
        const { error } = await supabase
          .from("staff")
          .update({
            first_name: formData.first_name,
            last_name: formData.last_name,
            email: formData.email || null,
            phone: formData.phone || null,
            pole: formData.pole || null,
            pole_id: formData.pole_id || null,
            role: formData.role || null,
            role_type: formData.role_type || null,
          })
          .eq("id", editingMember.id)

        if (error) throw error
        
        toast({
          title: "Succès",
          description: "Membre du staff mis à jour",
        })
      } else {
        const { error } = await supabase
          .from("staff")
          .insert({
            club_id: clubId,
            first_name: formData.first_name,
            last_name: formData.last_name,
            email: formData.email || null,
            phone: formData.phone || null,
            pole: formData.pole || null,
            pole_id: formData.pole_id || null,
            role: formData.role || null,
            role_type: formData.role_type || null,
          })

        if (error) throw error
        
        toast({
          title: "Succès",
          description: "Membre du staff créé",
        })
      }

      setIsDialogOpen(false)
      resetForm()
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de l'enregistrement",
        variant: "destructive",
      })
    }
  }

  const resetForm = () => {
    setFormData({
      first_name: "",
      last_name: "",
      email: "",
      phone: "",
      pole: "",
      pole_id: "",
      role: "",
      role_type: "",
    })
    setEditingMember(null)
  }

  const handleEdit = (member: Staff) => {
    setEditingMember(member)
    setFormData({
      first_name: member.first_name,
      last_name: member.last_name,
      email: member.email || "",
      phone: member.phone || "",
      pole: member.pole || "",
      pole_id: (member as any).pole_id || "",
      role: member.role || "",
      role_type: member.role_type || "",
    })
    setIsDialogOpen(true)
  }

  const handleDelete = async (id: string) => {
    if (!confirm("Êtes-vous sûr de vouloir supprimer ce membre du staff ?")) return

    try {
      const supabase = createClient()
      const { error } = await supabase
        .from("staff")
        .update({ is_active: false })
        .eq("id", id)

      if (error) throw error
      
      toast({
        title: "Succès",
        description: "Membre du staff supprimé",
      })
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Erreur lors de la suppression",
        variant: "destructive",
      })
    }
  }

  const formatDateTime = (iso: string) =>
    new Date(iso).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" })

  const normalizeStatus = (s?: string | null) => (s || "").toString().toUpperCase()
  const statusLabel = (s?: string | null) => {
    const n = normalizeStatus(s)
    if (n === "RESOLVED") return "Résolu"
    if (n === "IN_PROGRESS") return "En cours"
    if (n === "WAITING_PARTS") return "En attente"
    if (n === "ARCHIVED") return "Archivé"
    return "Ouvert"
  }

  const fetchMemberLogs = async (memberId: string) => {
    setLogsLoading(true)
    setLogsError(null)
    setLogsRows([])
    try {
      const supabase = createClient()

      const { data: legacyIncidents, error: legacyError } = await supabase
        .from("incidents")
        .select("id, ticket_code, created_at, in_progress_at, resolved_at, status, description, hole_number, location, courses(name)")
        .eq("club_id", clubId)
        .eq("is_active", true)
        .eq("assigned_to", memberId)
        .order("created_at", { ascending: false })
        .limit(80)
      if (legacyError) throw legacyError

      const { data: assigned, error: assignedError } = await supabase
        .from("incident_assignees")
        .select("incident_id")
        .eq("staff_id", memberId)
        .limit(200)
      if (assignedError) throw assignedError
      const ids = Array.from(new Set((assigned ?? []).map((x: any) => x.incident_id).filter(Boolean)))

      let relIncidents: any[] = []
      if (ids.length > 0) {
        const { data: rel, error: relError } = await supabase
          .from("incidents")
          .select("id, ticket_code, created_at, in_progress_at, resolved_at, status, description, hole_number, location, courses(name)")
          .eq("club_id", clubId)
          .eq("is_active", true)
          .in("id", ids.slice(0, 200))
        if (relError) throw relError
        relIncidents = rel ?? []
      }

      const merged = new Map<string, any>()
      ;(legacyIncidents ?? []).forEach((i: any) => merged.set(i.id, i))
      relIncidents.forEach((i: any) => merged.set(i.id, i))

      const rows = Array.from(merged.values()).map((inc: any) => {
        const at = String(inc.resolved_at || inc.in_progress_at || inc.created_at)
        const action = statusLabel(inc.status)
        const ticket = String(inc.ticket_code || String(inc.id || "").slice(0, 8) || "—")
        const place =
          inc.location ||
          (inc.hole_number != null ? `Trou ${inc.hole_number}` : "") ||
          (inc.courses?.name ? String(inc.courses.name) : "") ||
          "—"
        const message = String(inc.description || "").trim() || "—"
        return { at, action, ticket, place, message }
      })
      rows.sort((a, b) => new Date(b.at).getTime() - new Date(a.at).getTime())

      setLogsRows(rows.slice(0, 120))
    } catch (e: any) {
      clientLogger.error("staff-manager fetchMemberLogs", e)
      setLogsError("Impossible de charger l’activité de ce membre.")
    } finally {
      setLogsLoading(false)
    }
  }

  const poleLabels: Record<StaffPole, string> = {
    SPORTIF: "Sportif",
    HOSPITALITY: "Hospitalité",
    TECHNIQUE: "Technique",
    INFRASTRUCTURE: "Infrastructure",
    ALL: "Tous les pôles",
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-xl font-semibold text-[#1A3A32]">Membres du Staff</h2>
          <p className="text-sm text-slate-600 mt-1">
            Gérez les membres du staff et leurs affectations
          </p>
        </div>
        <Dialog open={isDialogOpen} onOpenChange={(open) => {
          setIsDialogOpen(open)
          if (!open) resetForm()
        }}>
          <DialogTrigger asChild>
            <Button className="bg-[#1A3A32] hover:bg-[#1A3A32]/90 text-white">
              <Plus className="h-4 w-4 mr-2" />
              Ajouter un membre
            </Button>
          </DialogTrigger>
          <DialogContent className="max-w-2xl">
            <DialogHeader>
              <DialogTitle>
                {editingMember ? "Modifier le membre" : "Nouveau membre"}
              </DialogTitle>
            </DialogHeader>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="first_name">Prénom *</Label>
                  <Input
                    id="first_name"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    required
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="last_name">Nom *</Label>
                  <Input
                    id="last_name"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    required
                    className="mt-1"
                  />
                </div>
              </div>
              <div>
                <Label htmlFor="pole">Pôle</Label>
                <Select
                  value={formData.pole_id || "none"}
                  onValueChange={(value) => {
                    const poleRow = poles.find((p) => p.id === value)
                    setFormData({
                      ...formData,
                      pole_id: value === "none" ? "" : value,
                      pole: poleRow?.name || "",
                    })
                  }}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Sélectionnez un pôle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    {poles.map((p) => (
                      <SelectItem key={p.id} value={p.id}>
                        {p.label || p.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="role_type">Type de rôle *</Label>
                <Select
                  value={formData.role_type || "none"}
                  onValueChange={(value) => setFormData({ ...formData, role_type: value === "none" ? "" : value as StaffRoleType })}
                >
                  <SelectTrigger className="mt-1">
                    <SelectValue placeholder="Sélectionnez un type de rôle" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="none">Aucun</SelectItem>
                    <SelectItem value="Admin">Admin</SelectItem>
                    <SelectItem value="Manager">Manager</SelectItem>
                    <SelectItem value="Staff">Staff</SelectItem>
                  </SelectContent>
                </Select>
              </div>
              <div>
                <Label htmlFor="role">Rôle détaillé</Label>
                <Input
                  id="role"
                  value={formData.role}
                  onChange={(e) => setFormData({ ...formData, role: e.target.value })}
                  className="mt-1"
                  placeholder="ex: Chef d'équipe, Technicien..."
                />
                <p className="text-xs text-slate-500 mt-1">Description du rôle (optionnel)</p>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <Label htmlFor="email">Email</Label>
                  <Input
                    id="email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="mt-1"
                  />
                </div>
                <div>
                  <Label htmlFor="phone">Téléphone</Label>
                  <Input
                    id="phone"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="mt-1"
                  />
                </div>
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
                  {editingMember ? "Modifier" : "Créer"}
                </Button>
              </div>
            </form>
          </DialogContent>
        </Dialog>
      </div>

      {/* Tableau Staff (style parcours) */}
      <div className="bg-white rounded-lg border border-[#E5E7EB] shadow-sm overflow-hidden">
        <table className="w-full">
          <thead className="bg-[#F9FAFB] border-b border-[#E5E7EB]">
            <tr>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Membre</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Rôle</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Pôle</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Tâches</th>
              <th className="px-4 py-3 text-left text-xs font-medium text-slate-500 uppercase tracking-wider">Actions</th>
            </tr>
          </thead>
          <tbody className="bg-white divide-y divide-[#E5E7EB]">
            {loading ? (
              <tr>
                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                  Chargement...
                </td>
              </tr>
            ) : staff.length === 0 ? (
              <tr>
                <td colSpan={5} className="px-4 py-12 text-center text-slate-500">
                  <Users className="h-10 w-10 text-slate-300 mx-auto mb-2" />
                  Aucun membre du staff
                </td>
              </tr>
            ) : (
              staff.map((member) => {
                const initials = `${member.first_name?.[0] || ""}${member.last_name?.[0] || ""}`.toUpperCase() || "?"
                const workload = tasksCount[member.id] || 0
                return (
                  <tr key={member.id} className="hover:bg-[#F9FAFB]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="h-10 w-10 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-bold text-sm">
                          {initials}
                        </div>
                        <div>
                          <div className="font-medium text-slate-900">{member.first_name} {member.last_name}</div>
                          <div className="text-xs text-slate-500">
                            {member.role_type}{member.role ? ` · ${member.role}` : ""}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-sm text-slate-600">
                      <div className="text-slate-900 font-medium">{member.role_type || "—"}</div>
                      {member.role ? <div className="text-xs text-slate-500">{member.role}</div> : null}
                    </td>
                    <td className="px-4 py-3">
                      {member.pole && (
                        <span className="inline-flex px-2 py-1 text-xs font-medium rounded-full bg-emerald-50 text-emerald-700">
                          {poles.find((p) => p.name === member.pole)?.label || poleLabels[member.pole as StaffPole] || member.pole}
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-sm">
                      <span className={workload > 0 ? "font-medium text-slate-900" : "text-slate-500"}>
                        {workload} tâche{workload > 1 ? "s" : ""} en cours
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <Button
                          variant="ghost"
                          size="sm"
                          className="h-8 gap-1.5 text-xs"
                          onClick={() => {
                            setLogsStaff(member)
                            setIsLogsOpen(true)
                            fetchMemberLogs(member.id)
                          }}
                        >
                          <FileText className="h-4 w-4" />
                          Logs
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => handleEdit(member)}>
                          <Edit className="h-4 w-4 text-slate-600" />
                        </Button>
                        <Button variant="ghost" size="sm" className="h-8 w-8 p-0" onClick={() => handleDelete(member.id)}>
                          <Trash2 className="h-4 w-4 text-red-600" />
                        </Button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <Dialog
        open={isLogsOpen}
        onOpenChange={(open) => {
          setIsLogsOpen(open)
          if (!open) {
            setLogsStaff(null)
            setLogsError(null)
            setLogsRows([])
            setLogsLoading(false)
          }
        }}
      >
        <DialogContent className="max-w-3xl">
          <DialogHeader>
            <DialogTitle>
              Journal d’activité — {logsStaff?.first_name} {logsStaff?.last_name}
            </DialogTitle>
          </DialogHeader>

          {logsError ? (
            <div className="rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700">
              {logsError}
            </div>
          ) : logsLoading ? (
            <div className="space-y-3">
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
              <Skeleton className="h-8 w-full" />
            </div>
          ) : logsRows.length === 0 ? (
            <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
              Aucun événement récent pour ce membre.
            </div>
          ) : (
            <div className="overflow-hidden rounded-xl border border-slate-200 bg-white">
              <div className="max-h-[60vh] overflow-auto">
                <table className="w-full text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs uppercase text-slate-500">
                    <tr>
                      <th className="px-4 py-3 text-left">Date</th>
                      <th className="px-4 py-3 text-left">Action</th>
                      <th className="px-4 py-3 text-left">Ticket</th>
                      <th className="px-4 py-3 text-left">Lieu</th>
                      <th className="px-4 py-3 text-left">Message</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-200">
                    {logsRows.map((r, idx) => (
                      <tr key={`${r.ticket}-${r.at}-${idx}`} className="hover:bg-slate-50">
                        <td className="px-4 py-3 whitespace-nowrap text-slate-600">{formatDateTime(r.at)}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex rounded-full border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-700">
                            {r.action}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-slate-900">{r.ticket}</td>
                        <td className="px-4 py-3 text-slate-700">{r.place}</td>
                        <td className="px-4 py-3 text-slate-600">{r.message}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </DialogContent>
      </Dialog>
    </div>
  )
}
