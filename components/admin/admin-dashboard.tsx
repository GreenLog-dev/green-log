"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { useRouter } from "next/navigation"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogFooter,
} from "@/components/ui/dialog"
import { createGolf, createManager, updateGolf, deleteGolf } from "@/lib/actions/admin-actions"
import { useToast } from "@/components/ui/use-toast"
import {
  Plus,
  Users,
  Flag,
  Loader2,
  AlertCircle,
  Pencil,
  Trash2,
} from "lucide-react"
import type { Golf } from "@/lib/types"

type Manager = { id: string; email: string; role: string; golf_id: string | null }

interface AdminDashboardProps {
  golfs: Pick<Golf, "id" | "name" | "slug" | "created_at">[]
  managers: Manager[]
}

export function AdminDashboard({ golfs, managers }: AdminDashboardProps) {
  const [golfName, setGolfName] = useState("")
  const [golfSlug, setGolfSlug] = useState("")
  const [managerEmail, setManagerEmail] = useState("")
  const [managerPassword, setManagerPassword] = useState("")
  const [managerGolfId, setManagerGolfId] = useState("")
  const [golfLoading, setGolfLoading] = useState(false)
  const [managerLoading, setManagerLoading] = useState(false)
  const [editingGolf, setEditingGolf] = useState<typeof golfs[0] | null>(null)
  const [editName, setEditName] = useState("")
  const [editSlug, setEditSlug] = useState("")
  const [deleteConfirm, setDeleteConfirm] = useState<typeof golfs[0] | null>(null)
  const { toast } = useToast()
  const router = useRouter()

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

  const handleCreateGolf = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setGolfLoading(true)
    const formData = new FormData()
    formData.set("name", golfName)
    formData.set("slug", golfSlug || golfName.toLowerCase().replace(/\s+/g, "-"))
    const result = await createGolf(formData)
    setGolfLoading(false)
    if (result.success) {
      toast({ title: "Golf créé" })
      setGolfName("")
      setGolfSlug("")
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const handleCreateManager = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault()
    setManagerLoading(true)
    const formData = new FormData()
    formData.set("email", managerEmail)
    formData.set("password", managerPassword)
    formData.set("golf_id", managerGolfId)
    const result = await createManager(formData)
    setManagerLoading(false)
    if (result.success) {
      toast({ title: "Manager créé" })
      setManagerEmail("")
      setManagerPassword("")
      setManagerGolfId("")
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const openEdit = (g: typeof golfs[0]) => {
    setEditingGolf(g)
    setEditName(g.name)
    setEditSlug(g.slug)
  }

  const handleUpdateGolf = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!editingGolf) return
    const formData = new FormData()
    formData.set("name", editName)
    formData.set("slug", editSlug)
    const result = await updateGolf(editingGolf.id, formData)
    if (result.success) {
      toast({ title: "Golf mis à jour" })
      setEditingGolf(null)
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const handleDeleteGolf = async () => {
    if (!deleteConfirm) return
    const result = await deleteGolf(deleteConfirm.id)
    if (result.success) {
      toast({ title: "Golf supprimé" })
      setDeleteConfirm(null)
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const getGolfName = (id: string) => golfs.find((g) => g.id === id)?.name ?? "—"

  return (
    <div className="p-8">
      <div className="mb-10">
        <h1 className="text-2xl font-bold text-white">Administration GreenLog</h1>
        <p className="mt-1 text-slate-400">Gérez les golfs et les comptes managers</p>
      </div>

      {/* Stats */}
      <div className="mb-10 grid gap-4 sm:grid-cols-2">
        <Card className="border-slate-800 bg-slate-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-slate-200">
              <Flag className="h-4 w-4 text-emerald-400" />
              Golfs
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-white">{golfs.length}</p>
          </CardContent>
        </Card>
        <Card className="border-slate-800 bg-slate-900/50">
          <CardHeader className="pb-2">
            <CardTitle className="flex items-center gap-2 text-base text-slate-200">
              <Users className="h-4 w-4 text-emerald-400" />
              Managers
            </CardTitle>
          </CardHeader>
          <CardContent>
            <p className="text-3xl font-bold text-white">{managers.length}</p>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-8 lg:grid-cols-2">
        {/* Liste des golfs */}
        <Card className="border-slate-800 bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-slate-100">Golfs</CardTitle>
            <CardDescription className="text-slate-400">
              Liste des golfs configurés
            </CardDescription>
          </CardHeader>
          <CardContent>
            {golfs.length === 0 ? (
              <p className="py-8 text-center text-slate-500">Aucun golf</p>
            ) : (
              <div className="space-y-2">
                {golfs.map((g) => (
                  <div
                    key={g.id}
                    className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-800/30 px-4 py-3"
                  >
                    <div>
                      <p className="font-medium text-white">{g.name}</p>
                      <p className="text-xs text-slate-500">{g.slug}</p>
                    </div>
                    <div className="flex gap-2">
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-400 hover:text-white"
                        onClick={() => openEdit(g)}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-slate-400 hover:text-red-400"
                        onClick={() => setDeleteConfirm(g)}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Créer un golf */}
        <Card className="border-slate-800 bg-slate-900/50">
          <CardHeader>
            <CardTitle className="text-slate-100">Nouveau Golf</CardTitle>
            <CardDescription className="text-slate-400">
              Ajouter un golf à la plateforme
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreateGolf} className="space-y-4">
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
                  className="mt-1 font-mono border-slate-700 bg-slate-800 text-white"
                />
              </div>
              <Button
                type="submit"
                disabled={golfLoading}
                className="w-full bg-emerald-600 hover:bg-emerald-700"
              >
                {golfLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Plus className="h-4 w-4 mr-2" />}
                Créer le golf
              </Button>
            </form>
          </CardContent>
        </Card>
      </div>

      {/* Managers */}
      <Card className="mt-8 border-slate-800 bg-slate-900/50">
        <CardHeader>
          <CardTitle className="text-slate-100">Managers</CardTitle>
          <CardDescription className="text-slate-400">
            Comptes managers par golf
          </CardDescription>
        </CardHeader>
        <CardContent className="space-y-6">
          {managers.length === 0 ? (
            <p className="py-6 text-center text-slate-500">Aucun manager</p>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-slate-800">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800 bg-slate-800/50">
                    <th className="px-4 py-3 text-left font-medium text-slate-300">Email</th>
                    <th className="px-4 py-3 text-left font-medium text-slate-300">Golf</th>
                  </tr>
                </thead>
                <tbody>
                  {managers.map((m) => (
                    <tr key={m.id} className="border-b border-slate-800/50">
                      <td className="px-4 py-3 text-white">{m.email}</td>
                      <td className="px-4 py-3 text-slate-400">{m.golf_id ? getGolfName(m.golf_id) : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          <form onSubmit={handleCreateManager} className="rounded-lg border border-slate-800 bg-slate-800/30 p-4">
            <p className="mb-4 font-medium text-slate-200">Créer un manager</p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <Label className="text-slate-400">Email</Label>
                <Input
                  type="email"
                  placeholder="manager@golf.com"
                  value={managerEmail}
                  onChange={(e) => setManagerEmail(e.target.value)}
                  required
                  className="mt-1 border-slate-700 bg-slate-800 text-white"
                />
              </div>
              <div>
                <Label className="text-slate-400">Mot de passe</Label>
                <Input
                  type="password"
                  placeholder="••••••••"
                  value={managerPassword}
                  onChange={(e) => setManagerPassword(e.target.value)}
                  required
                  minLength={6}
                  className="mt-1 border-slate-700 bg-slate-800 text-white"
                />
              </div>
              <div>
                <Label className="text-slate-400">Golf</Label>
                <Select value={managerGolfId} onValueChange={setManagerGolfId} required>
                  <SelectTrigger className="mt-1 border-slate-700 bg-slate-800 text-white">
                    <SelectValue placeholder="Sélectionner" />
                  </SelectTrigger>
                  <SelectContent>
                    {golfs.map((g) => (
                      <SelectItem key={g.id} value={g.id}>{g.name}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="flex items-end">
                <Button
                  type="submit"
                  disabled={managerLoading || golfs.length === 0}
                  className="w-full bg-emerald-600 hover:bg-emerald-700"
                >
                  {managerLoading ? <Loader2 className="h-4 w-4 animate-spin" /> : <Users className="h-4 w-4 mr-2" />}
                  Créer
                </Button>
              </div>
            </div>
            {golfs.length === 0 && (
              <p className="mt-2 flex items-center gap-2 text-sm text-amber-400">
                <AlertCircle className="h-4 w-4" />
                Créez d&apos;abord un golf
              </p>
            )}
          </form>
        </CardContent>
      </Card>

      {/* Modal édition */}
      <Dialog open={!!editingGolf} onOpenChange={() => setEditingGolf(null)}>
        <DialogContent className="border-slate-800 bg-slate-900 text-white">
          <DialogHeader>
            <DialogTitle>Modifier le golf</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleUpdateGolf} className="space-y-4">
            <div>
              <Label className="text-slate-300">Nom</Label>
              <Input
                value={editName}
                onChange={(e) => setEditName(e.target.value)}
                required
                className="mt-1 border-slate-700 bg-slate-800"
              />
            </div>
            <div>
              <Label className="text-slate-300">Slug</Label>
              <Input
                value={editSlug}
                onChange={(e) => setEditSlug(e.target.value)}
                required
                className="mt-1 font-mono border-slate-700 bg-slate-800"
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditingGolf(null)}>
                Annuler
              </Button>
              <Button type="submit" className="bg-emerald-600 hover:bg-emerald-700">
                Enregistrer
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal suppression */}
      <Dialog open={!!deleteConfirm} onOpenChange={() => setDeleteConfirm(null)}>
        <DialogContent className="border-slate-800 bg-slate-900 text-white">
          <DialogHeader>
            <DialogTitle>Supprimer le golf ?</DialogTitle>
          </DialogHeader>
          <p className="text-slate-400">
            {deleteConfirm?.name} sera supprimé ainsi que les clubs et données associés.
          </p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Annuler
            </Button>
            <Button variant="destructive" onClick={handleDeleteGolf}>
              Supprimer
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}
