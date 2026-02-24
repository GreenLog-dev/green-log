"use client"

import { useState, useMemo } from "react"
import { useRouter } from "next/navigation"
import { motion } from "framer-motion"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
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
import { createManager, setProfileActive } from "@/lib/actions/admin-actions"
import { useToast } from "@/components/ui/use-toast"
import { Plus, Search, Users, Loader2, AlertCircle, Power, PowerOff } from "lucide-react"

type Manager = { id: string; email: string; role: string; golf_id: string | null; is_active?: boolean }

interface ManagersPageProps {
  managers: Manager[]
  golfs: { id: string; name: string }[]
}

export function ManagersPage({ managers, golfs }: ManagersPageProps) {
  const router = useRouter()
  const { toast } = useToast()
  const [search, setSearch] = useState("")
  const [showCreate, setShowCreate] = useState(false)
  const [managerEmail, setManagerEmail] = useState("")
  const [managerPassword, setManagerPassword] = useState("")
  const [managerDisplayName, setManagerDisplayName] = useState("")
  const [managerGolfId, setManagerGolfId] = useState("")
  const [loading, setLoading] = useState(false)
  const [togglingId, setTogglingId] = useState<string | null>(null)

  const filtered = useMemo(() => {
    if (!search.trim()) return managers
    const q = search.toLowerCase().trim()
    return managers.filter((m) => m.email.toLowerCase().includes(q))
  }, [managers, search])

  const getGolfName = (id: string) => golfs.find((g) => g.id === id)?.name ?? "—"

  const handleToggleActive = async (manager: Manager) => {
    const active = !(manager.is_active ?? true)
    setTogglingId(manager.id)
    const result = await setProfileActive(manager.id, active)
    setTogglingId(null)
    if (result.success) {
      toast({ title: active ? "Manager réactivé" : "Manager désactivé" })
      router.refresh()
    } else {
      toast({ title: "Erreur", description: result.error, variant: "destructive" })
    }
  }

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    const formData = new FormData()
    formData.set("email", managerEmail)
    formData.set("password", managerPassword)
    formData.set("display_name", managerDisplayName)
    formData.set("golf_id", managerGolfId)
    const result = await createManager(formData)
    setLoading(false)
    if (result.success) {
      toast({ title: "Manager créé" })
      setShowCreate(false)
      setManagerEmail("")
      setManagerPassword("")
      setManagerDisplayName("")
      setManagerGolfId("")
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
            <h1 className="text-2xl font-bold text-white">Managers</h1>
            <p className="mt-1 text-slate-400">{managers.length} manager(s) au total</p>
          </div>
          <Button
            onClick={() => setShowCreate(true)}
            disabled={golfs.length === 0}
            className="bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50"
          >
            <Plus className="mr-2 h-4 w-4" />
            Nouveau manager
          </Button>
        </div>

        {golfs.length === 0 && (
          <div className="mb-6 flex items-center gap-2 rounded-lg border border-amber-800/50 bg-amber-950/30 px-4 py-3 text-amber-400">
            <AlertCircle className="h-5 w-5 shrink-0" />
            <p>Créez d&apos;abord un golf pour pouvoir ajouter des managers.</p>
          </div>
        )}

        {/* Search */}
        <div className="mb-6">
          <div className="relative max-w-md">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
            <Input
              placeholder="Rechercher par email..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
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
                    Email
                  </th>
                  <th className="px-6 py-4 text-left text-xs font-medium uppercase tracking-wider text-slate-400">
                    Golf
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {filtered.length === 0 ? (
                  <tr>
                    <td colSpan={2} className="px-6 py-12 text-center text-slate-500">
                      {search ? "Aucun résultat" : "Aucun manager"}
                    </td>
                  </tr>
                ) : (
                  filtered.map((m) => (
                    <motion.tr
                      key={m.id}
                      initial={{ opacity: 0 }}
                      animate={{ opacity: 1 }}
                      className="transition-colors hover:bg-slate-800/30"
                    >
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-800">
                            <Users className="h-5 w-5 text-blue-400" />
                          </div>
                          <span className="font-medium text-white">{m.email}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-slate-400">
                        {m.golf_id ? getGolfName(m.golf_id) : "—"}
                      </td>
                      <td className="px-6 py-4">
                        <span className={m.is_active !== false ? "text-emerald-400" : "text-slate-500"}>
                          {m.is_active !== false ? "Actif" : "Désactivé"}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => handleToggleActive(m)}
                          disabled={togglingId !== null}
                          className="text-slate-400 hover:text-white"
                          title={m.is_active !== false ? "Désactiver" : "Réactiver"}
                        >
                          {togglingId === m.id ? (
                            <Loader2 className="h-4 w-4 animate-spin" />
                          ) : m.is_active !== false ? (
                            <PowerOff className="h-4 w-4" />
                          ) : (
                            <Power className="h-4 w-4 text-emerald-400" />
                          )}
                        </Button>
                      </td>
                    </motion.tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Create modal */}
      <Dialog open={showCreate} onOpenChange={setShowCreate}>
        <DialogContent className="border-slate-800 bg-slate-900">
          <DialogHeader>
            <DialogTitle className="text-white">Nouveau manager</DialogTitle>
          </DialogHeader>
          <form onSubmit={handleCreate} className="space-y-4">
            <div>
              <Label className="text-slate-300">Nom affiché</Label>
              <Input
                placeholder="ex: Alain Dupont"
                value={managerDisplayName}
                onChange={(e) => setManagerDisplayName(e.target.value)}
                className="mt-1 border-slate-700 bg-slate-800 text-white"
              />
              <p className="mt-1 text-xs text-slate-500">Nom affiché dans la sidebar (optionnel)</p>
            </div>
            <div>
              <Label className="text-slate-300">Email</Label>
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
              <Label className="text-slate-300">Mot de passe</Label>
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
              <Label className="text-slate-300">Golf</Label>
              <Select value={managerGolfId} onValueChange={setManagerGolfId} required>
                <SelectTrigger className="mt-1 border-slate-700 bg-slate-800 text-white">
                  <SelectValue placeholder="Sélectionner un golf" />
                </SelectTrigger>
                <SelectContent>
                  {golfs.map((g) => (
                    <SelectItem key={g.id} value={g.id}>
                      {g.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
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
    </div>
  )
}
