"use client"

import { useEffect, useState } from "react"
import { motion } from "framer-motion"
import { Settings, Phone, Key, MapPin, Cloud, Loader2, AlertCircle } from "lucide-react"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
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
import { useToast } from "@/components/ui/use-toast"
import { Skeleton } from "@/components/ui/skeleton"

interface Golf {
  id: string
  name: string
  slug: string
}

interface Club {
  id: string
  nom: string
  adresse: string | null
  whatsapp_number: string | null
  api_key: string | null
  latitude: number | null
  longitude: number | null
}

export default function AdminParametresPage() {
  const { toast } = useToast()
  const [golfs, setGolfs] = useState<Golf[]>([])
  const [selectedGolfId, setSelectedGolfId] = useState<string>("")
  const [club, setClub] = useState<Club | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [form, setForm] = useState({
    adresse: "",
    whatsapp_number: "",
    api_key: "",
    latitude: "",
    longitude: "",
  })

  useEffect(() => {
    fetch("/api/admin/golfs-list")
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => {
        setGolfs(data ?? [])
        if (data?.length && !selectedGolfId) {
          setSelectedGolfId(data[0].id)
        }
      })
      .catch(() => setGolfs([]))
      .finally(() => setLoading(false))
  }, [])

  useEffect(() => {
    if (!selectedGolfId) {
      setClub(null)
      return
    }
    setLoading(true)
    fetch(`/api/clubs?golf_id=${selectedGolfId}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data) => {
        setClub(data)
        if (data) {
          setForm({
            adresse: data.adresse || "",
            whatsapp_number: data.whatsapp_number || "",
            api_key: data.api_key || "",
            latitude: data.latitude != null ? String(data.latitude) : "",
            longitude: data.longitude != null ? String(data.longitude) : "",
          })
        }
      })
      .catch(() => setClub(null))
      .finally(() => setLoading(false))
  }, [selectedGolfId])

  const handleSave = async () => {
    if (!club?.id) return
    setSaving(true)
    try {
      const res = await fetch("/api/clubs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: club.id,
          adresse: form.adresse || null,
          whatsapp_number: form.whatsapp_number || null,
          api_key: form.api_key || null,
          latitude: form.latitude ? parseFloat(form.latitude) : null,
          longitude: form.longitude ? parseFloat(form.longitude) : null,
        }),
      })
      if (!res.ok) throw new Error("Erreur de sauvegarde")
      toast({ title: "Paramètres sauvegardés" })
      const data = await res.json()
      setClub(data)
    } catch {
      toast({ title: "Erreur", description: "Impossible de sauvegarder.", variant: "destructive" })
    } finally {
      setSaving(false)
    }
  }

  if (loading && golfs.length === 0) {
    return (
      <div className="p-8">
        <Skeleton className="h-10 w-64 mb-6" />
        <Skeleton className="h-64 w-full" />
      </div>
    )
  }

  if (golfs.length === 0) {
    return (
      <div className="p-8 flex flex-col items-center justify-center min-h-[300px] text-slate-400">
        <AlertCircle className="h-12 w-12 mb-4" />
        <p>Aucun golf. Créez un golf dans la section Golfs.</p>
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="p-8"
    >
      <div className="mb-8">
        <h1 className="text-2xl font-bold text-white flex items-center gap-2">
          <Settings className="h-6 w-6" />
          Paramètres avancés
        </h1>
        <p className="text-slate-400 mt-1">
          WhatsApp, API, adresse et météo pour chaque golf
        </p>
      </div>

      <div className="space-y-6">
        <div>
          <Label className="text-slate-300">Golf à configurer</Label>
          <Select value={selectedGolfId} onValueChange={setSelectedGolfId}>
            <SelectTrigger className="mt-2 max-w-md bg-slate-800 border-slate-700 text-white">
              <SelectValue />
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

        {loading && !club ? (
          <Skeleton className="h-64 w-full bg-slate-800/50" />
        ) : club ? (
          <Card className="border-slate-700 bg-slate-800/50">
            <CardHeader>
              <CardTitle className="text-white">{club.nom}</CardTitle>
              <CardDescription className="text-slate-400">
                Adresse, WhatsApp, clé API et coordonnées pour la météo (Open-Meteo)
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-6">
              <div>
                <Label htmlFor="adresse" className="text-slate-300 flex items-center gap-2">
                  <MapPin className="h-4 w-4" />
                  Adresse
                </Label>
                <Input
                  id="adresse"
                  value={form.adresse}
                  onChange={(e) => setForm({ ...form, adresse: e.target.value })}
                  placeholder="Ex: 123 Avenue du Golf, 64200 Biarritz"
                  className="mt-2 bg-slate-900 border-slate-600 text-white"
                />
              </div>

              <div className="grid gap-6 md:grid-cols-2">
                <div>
                  <Label htmlFor="whatsapp" className="text-slate-300 flex items-center gap-2">
                    <Phone className="h-4 w-4" />
                    Numéro WhatsApp
                  </Label>
                  <Input
                    id="whatsapp"
                    value={form.whatsapp_number}
                    onChange={(e) => setForm({ ...form, whatsapp_number: e.target.value })}
                    placeholder="+33612345678"
                    className="mt-2 bg-slate-900 border-slate-600 text-white"
                  />
                </div>
                <div>
                  <Label htmlFor="api_key" className="text-slate-300 flex items-center gap-2">
                    <Key className="h-4 w-4" />
                    API Key (optionnel)
                  </Label>
                  <Input
                    id="api_key"
                    type="password"
                    value={form.api_key}
                    onChange={(e) => setForm({ ...form, api_key: e.target.value })}
                    placeholder="Clé API"
                    className="mt-2 bg-slate-900 border-slate-600 text-white"
                  />
                </div>
              </div>

              <div className="border-t border-slate-700 pt-6">
                <h3 className="text-sm font-medium text-slate-300 flex items-center gap-2 mb-4">
                  <Cloud className="h-4 w-4" />
                  Météo (Open-Meteo, gratuit)
                </h3>
                <p className="text-xs text-slate-500 mb-4">
                  Coordonnées GPS pour afficher la météo dans l’en-tête. Ex: Biarritz → 43.4832, -1.5586
                </p>
                <div className="grid gap-4 md:grid-cols-2">
                  <div>
                    <Label htmlFor="latitude">Latitude</Label>
                    <Input
                      id="latitude"
                      type="text"
                      value={form.latitude}
                      onChange={(e) => setForm({ ...form, latitude: e.target.value })}
                      placeholder="43.4832"
                      className="mt-2 bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                  <div>
                    <Label htmlFor="longitude">Longitude</Label>
                    <Input
                      id="longitude"
                      type="text"
                      value={form.longitude}
                      onChange={(e) => setForm({ ...form, longitude: e.target.value })}
                      placeholder="-1.5586"
                      className="mt-2 bg-slate-900 border-slate-600 text-white"
                    />
                  </div>
                </div>
              </div>

              <Button
                onClick={handleSave}
                disabled={saving}
                className="bg-emerald-600 hover:bg-emerald-700 text-white"
              >
                {saving ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Enregistrement...
                  </>
                ) : (
                  "Enregistrer"
                )}
              </Button>
            </CardContent>
          </Card>
        ) : (
          <div className="text-slate-400 flex items-center gap-2">
            <AlertCircle className="h-5 w-5" />
            Aucun club pour ce golf
          </div>
        )}
      </div>
    </motion.div>
  )
}
