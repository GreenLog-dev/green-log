"use client"

import { useState, useMemo } from "react"
import { useRouter, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { createGolf, updateGolf, deleteGolf, setGolfActive } from "@/lib/actions/admin-actions"
import { useToast } from "@/components/ui/use-toast"
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  Flag,
  Loader2,
  ChevronLeft,
  ChevronRight,
  Building2,
  Power,
  PowerOff,
} from "lucide-react"
import type { Golf } from "@/lib/types"

const PAGE_SIZE = 20

interface GolfsPageProps {
  golfs: (Pick<Golf, "id" | "name" | "slug" | "created_at"> & { whatsapp_phone_number_id?: string | null; is_active?: boolean })[]
  clubsByGolf: Record<string, number>
}

export function GolfsPage({ golfs, clubsByGolf }: GolfsPageProps) {
  const router = useRouter()
  const searchParams = useSearchParams()
  const { toast } = useToast()
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(0)
  const [editingGolf, setEditingGolf] = useState<typeof golfs[0] | null>(null)
  const [editName, setEditName] = useState("")
  const [editSlug, setEditSlug] = useState("")
  const [editWhatsAppPhoneId, setEditWhatsAppPhoneId] = useState("")
  const [deleteConfirm, setDeleteConfirm] = useState<typeof golfs[0] | null>(null)
  const [showCreate, setShowCreate] = useState(searchParams.get("action") === "new")
  const [golfName, setGolfName] = useState("")
  const [golfSlug, setGolfSlug] = useState("")
  const [loading, setLoading] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!search.trim()) return golfs
    const q = search.toLowerCase().trim()
    return golfs.filter((g) =>
      g.name.toLowerCase().includes(q) || g.slug.toLowerCase().includes(q)
    )
  }, [golfs, search])

  const totalPages = Math.ceil(filtered.length / PAGE_SIZE) || 1
  const paginated = useMemo(
    () => filtered.slice(page * PAGE_SIZE, (page + 1) * PAGE_SIZE),
    [filtered, page]
  )

  const handleGolfSlugFromName = (name: string) => {
    setGolfName(name)
    setGolfSlug(
      name
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "")
    )
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const formData = new FormData()
    formData.set("name", golfName)
    formData.set("slug", golfSlug || golfName.toLowerCase().replace(/\s+/g, "-"))
    const result = await createGolf(formData)
    setLoading(false)
    if (result.success) {
      toast({ title: "Golf créé" })
      setShowCreate(false)
      setGolfName("")
      setGolfSlug("")
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const openEditDialog = (golf: typeof golfs[0]) => {
    setEditingGolf(golf)
    setEditName(golf.name)
    setEditSlug(golf.slug)
    setEditWhatsAppPhoneId(golf.whatsapp_phone_number_id || "")
  }

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingGolf) return
    setLoading(true)
    const formData = new FormData()
    formData.set("name", editName)
    formData.set("slug", editSlug)
    formData.set("whatsapp_phone_number_id", editWhatsAppPhoneId.trim() || "")
    const result = await updateGolf(editingGolf.id, formData)
    setLoading(false)
    if (result.success) {
      toast({ title: "Golf mis à jour" })
      setEditingGolf(null)
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const handleDelete = async () => {
    if (!deleteConfirm) return
    setLoading(true)
    const result = await deleteGolf(deleteConfirm.id)
    setLoading(false)
    if (result.success) {
      toast({ title: "Golf supprimé" })
      setDeleteConfirm(null)
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const handleToggleActive = async (golf: typeof golfs[0]) => {
    const active = !(golf.is_active ?? true)
    setTogglingId(golf.id)
    const result = await setGolfActive(golf.id, active)
    setTogglingId(null)
    if (result.success) {
      toast({ title: active ? "Golf réactivé" : "Golf désactivé" })
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  return (
    <div className="min-h-screen p-8">
      <div className="mx-auto max-w-7xl">
        <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold text-white">Golfs</h1>
            <p className="mt-1 text-slate-400">{golfs.length} golf(s) au total</p>
          </div>
          <Button
            onClick={() => setShowCreate(true)}
            className="bg-emerald-600 text-white hover:bg-emerald-700"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nouveau golf
          </Button>
        </div>

        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              placeholder="Rechercher par nom ou slug..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(0)
              }}
              className="border-slate-700 bg-slate-900 pl-10 text-white placeholder:text-slate-500"
            />
          </div>
        </div>

        {/* Table */}
        <div className="overflow-hidden rounded-xl border border-slate-800 bg-slate-900/50">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-800/50">
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Golf
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Slug
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Statut
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Clubs
                  </th>
                  <th className="px-6 py-4 text-right text-xs font-medium uppercase tracking-wider text-slate-400">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {paginated.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-slate-500">
                      {search ? "Aucun résultat" : "Aucun golf"}
                    </td>
                  </tr>
                ) : (
                  paginated.map((g) => (
                    <motion.tr
                      key={g.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="group transition-colors hover:bg-slate-800/30"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800">
                            <Flag className="h-5 w-5 text-emerald-400" />
                          </div>
                          <span className="font-medium text-white">{g.name}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 font-mono text-sm text-slate-400">{g.slug}</td>
                      <td className="px-6 py-4">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                            g.is_active !== false
                              ? "bg-emerald-500/20 text-emerald-400"
                              : "bg-amber-500/20 text-amber-400"
                          }`}
                        >
                          {g.is_active !== false ? "Actif" : "Désactivé"}
                        </span>
                      </td>
                      <td className="px-6 py-4">
                        <span className="inline-flex items-center gap-1.5 text-slate-300">
                          <Building2 className="h-4 w-4 text-slate-500" />
                          {clubsByGolf[g.id] ?? 0}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="flex justify-end gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            className="text-slate-400 hover:bg-slate-700 hover:text-white"
                            onClick={() => handleToggleActive(g)}
                            disabled={togglingId === g.id}
                          >
                            {togglingId === g.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : g.is_active !== false ? (
                              <span title="Désactiver l'accès">
                                <PowerOff className="h-4 w-4" />
                              </span>
                            ) : (
                              <span title="Réactiver l'accès">
                                <Power className="h-4 w-4" />
                              </span>
                            )}
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:bg-slate-700 hover:text-white"
                            onClick={() => openEditDialog(g)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="ghost"
                            size="icon"
                            className="h-8 w-8 text-slate-400 hover:bg-red-900/30 hover:text-red-400"
                            onClick={() => setDeleteConfirm(g)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex items-center justify-between border-t border-slate-800 px-6 py-3">
              <p className="text-sm text-slate-500">
                {page * PAGE_SIZE + 1}-{Math.min((page + 1) * PAGE_SIZE, filtered.length)} sur {filtered.length}
              </p>
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.max(0, p - 1))}
                  disabled={page === 0}
                  className="border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() => setPage((p) => Math.min(totalPages - 1, p + 1))}
                  disabled={page >= totalPages - 1}
                  className="border-slate-700 text-slate-300 hover:bg-slate-800"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Create modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="border-slate-800 bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-white">Nouveau golf</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label className="text-slate-300">Nom</Label>
              <Input
                placeholder="ex: Golf de Saint-Cloud"
                value={golfName}
                onChange={(e) => handleGolfSlugFromName(e.target.value)}
                required
                className="mt-1 border-slate-700 bg-slate-800 text-white"
              />
            </div>
            <div>
              <Label className="text-slate-300">Slug</Label>
              <Input
                placeholder="golf-saint-cloud"
                value={golfSlug}
                onChange={(e) => setGolfSlug(e.target.value)}
                required
                className="mt-1 border-slate-700 bg-slate-800 font-mono text-white"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setShowCreate(false)} className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white">
                Annuler
              </Button>
              <Button type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Créer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Edit modal */}
      <Dialog open={!!editingGolf} onOpenChange={() => setEditingGolf(null)}>
        <DialogContent className="border-slate-800 bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-white">Modifier le golf</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdate} className="space-y-4">
            <div>
              <Label className="text-slate-300">Nom</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="mt-1 border-slate-700 bg-slate-800 text-white"
              />
            </div>
            <div>
              <Label className="text-slate-300">Slug</Label>
              <Input
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
                required
                className="mt-1 border-slate-700 bg-slate-800 font-mono text-white"
              />
            </div>
            <div>
              <Label className="text-slate-300">WhatsApp Phone Number ID (Meta)</Label>
              <Input
                value={editWhatsAppPhoneId}
                onChange={(e) => setEditWhatsAppPhoneId(e.target.value)}
                placeholder="ex: 956203737580986"
                className="mt-1 border-slate-700 bg-slate-800 font-mono text-white"
              />
              <p className="mt-1 text-xs text-slate-500">
                ID du numéro de téléphone Meta pour le webhook WhatsApp. Trouvable dans Meta for Developers → WhatsApp → Numéros.
              </p>
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingGolf(null)} className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white">
                Annuler
              </Button>
              <Button type="submit" disabled={loading} className="bg-emerald-600 hover:bg-emerald-700">
                {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Enregistrer"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Delete confirm */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="border-slate-800 bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-white">Supprimer le golf ?</DialogTitle>
          </DialogHeader>
          <p className="text-slate-400">
            {deleteConfirm?.name} sera supprimé ainsi que les clubs et données associés.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)} className="border-slate-700 bg-slate-800 text-slate-200 hover:bg-slate-700 hover:text-white">
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleDelete} disabled={loading}>
              {loading ? <Loader2 className="h-4 w-4 animate-spin" /> : "Supprimer"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
