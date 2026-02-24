"use client"

import { useEffect, useState, type ChangeEvent } from "react"
import { motion } from "framer-motion"
import Image from "next/image"
import { Settings, Home, Phone, Key, Loader2, AlertCircle } from "lucide-react"

import { PremiumSidebar } from "@/components/dashboard/premium-sidebar"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Skeleton } from "@/components/ui/skeleton"
import { useToast } from "@/components/ui/use-toast"
import { Club } from "@/lib/types"
import { createClient } from "@/lib/supabase/client"
import { useUserContext } from "@/lib/user-context"

const hexToHsl = (hex: string) => {
  const sanitized = hex.replace("#", "")
  const bigint = parseInt(sanitized, 16)
  const r = (bigint >> 16) & 255
  const g = (bigint >> 8) & 255
  const b = bigint & 255

  const rNorm = r / 255
  const gNorm = g / 255
  const bNorm = b / 255
  const max = Math.max(rNorm, gNorm, bNorm)
  const min = Math.min(rNorm, gNorm, bNorm)
  let h = 0
  let s = 0
  const l = (max + min) / 2

  if (max !== min) {
    const d = max - min
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
    switch (max) {
      case rNorm:
        h = (gNorm - bNorm) / d + (gNorm < bNorm ? 6 : 0)
        break
      case gNorm:
        h = (bNorm - rNorm) / d + 2
        break
      case bNorm:
        h = (rNorm - gNorm) / d + 4
        break
    }
    h /= 6
  }

  const hDeg = Math.round(h * 360)
  const sPerc = Math.round(s * 100)
  const lPerc = Math.round(l * 100)
  return `${hDeg} ${sPerc}% ${lPerc}%`
}

export default function SettingsPage() {
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? null
  const [club, setClub] = useState<Club | null>(null)
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const { toast } = useToast()
  const [logoUploading, setLogoUploading] = useState(false)

  const [clubForm, setClubForm] = useState({
    nom: "",
    primary_color: "#064e3b",
    logo: "",
  })

  useEffect(() => {
    if (clubId) fetchClub()
    else setLoading(false)
  }, [clubId])

  useEffect(() => {
    const brand = clubForm.primary_color || "#064e3b"
    document.documentElement.style.setProperty("--brand-color", brand)
    document.documentElement.style.setProperty("--primary", hexToHsl(brand))
  }, [clubForm.primary_color])

  const fetchClub = async () => {
    if (!clubId) return
    try {
      setLoading(true)
      const response = await fetch(`/api/clubs?id=${clubId}`)
      if (!response.ok) throw new Error("Erreur de chargement")
      const data = await response.json()
      setClub(data)
      setClubForm({
        nom: data.nom || "",
        primary_color: data.primary_color || "#064e3b",
        logo: data.logo || "",
      })
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de charger les paramètres du club.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  const handleSaveClub = async () => {
    if (!clubId) return
    try {
      setSaving(true)
      const response = await fetch("/api/clubs", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: clubId,
          nom: clubForm.nom,
          primary_color: clubForm.primary_color,
          logo: clubForm.logo,
        }),
      })

      if (!response.ok) throw new Error("Erreur de sauvegarde")

      toast({
        title: "Paramètres sauvegardés",
        description: "Les modifications ont été enregistrées avec succès.",
      })

      fetchClub()
    } catch (error) {
      toast({
        title: "Erreur",
        description: "Impossible de sauvegarder les paramètres.",
        variant: "destructive",
      })
    } finally {
      setSaving(false)
    }
  }

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !clubId) return

    try {
      setLogoUploading(true)
      const formData = new FormData()
      formData.append("logo", file)
      formData.append("club_id", clubId)

      const response = await fetch("/api/clubs/logo", {
        method: "POST",
        body: formData,
      })

      if (!response.ok) {
        const err = await response.json()
        throw new Error(err.error || "Upload échoué")
      }

      const data = await response.json()
      const newLogo = data.logo_url
      setClubForm((prev) => ({ ...prev, logo: newLogo }))
      await fetchClub()

      toast({
        title: "Logo mis à jour",
        description: "Le logo a été importé avec succès.",
      })
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible d'uploader le logo.",
        variant: "destructive",
      })
    } finally {
      setLogoUploading(false)
    }
  }

  if (!userContext) {
    return (
      <div className="flex h-screen items-center justify-center">
        <div className="animate-pulse text-slate-500">Chargement...</div>
      </div>
    )
  }

  if (!clubId) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="flex h-screen overflow-hidden bg-slate-50 font-sans"
      >
        <PremiumSidebar />
        <div className="lg:ml-64 flex-1 flex items-center justify-center p-8">
          <div className="text-center max-w-md">
            <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-900 mb-2">Aucun club configuré</h2>
            <p className="text-slate-600">
              Votre golf n&apos;a pas encore de club. Contactez le super-administrateur.
            </p>
          </div>
        </div>
      </motion.div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.3 }}
      className="flex h-screen overflow-hidden bg-slate-50 font-sans"
    >
      <PremiumSidebar />
      <div className="lg:ml-64 flex flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto">
          <div className="w-full px-8 pb-10">
            <div className="-mx-8 px-8 pt-6 pb-5 sticky top-0 z-40 bg-slate-50/80 shadow-sm backdrop-blur-md">
              <h1 className="text-3xl font-extrabold tracking-tight text-slate-900">
                Paramètres du club
              </h1>
              <p className="mt-1.5 text-sm text-slate-600">
                Logo, couleurs et informations principales
              </p>
            </div>

            <motion.div
              initial={{ opacity: 0, x: -20 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ duration: 0.3 }}
              className="space-y-8 pt-8"
            >
              <Card>
                <CardHeader>
                  <CardTitle className="flex items-center gap-2 text-slate-900">
                    <Settings className="h-5 w-5" />
                    Branding & club
                  </CardTitle>
                  <CardDescription className="text-slate-500">
                    Personnalisez l'identité visuelle et les coordonnées du club
                  </CardDescription>
                </CardHeader>
                <CardContent className="space-y-6">
                  {loading ? (
                    <div className="space-y-4">
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-10 w-full" />
                      <Skeleton className="h-24 w-full" />
                    </div>
                  ) : (
                    <>
                      <div>
                        <Label htmlFor="nom" className="text-slate-900 font-medium">
                          Nom du Golf
                        </Label>
                        <div className="relative mt-2">
                          <Home className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                          <Input
                            id="nom"
                            value={clubForm.nom}
                            onChange={(e) => setClubForm({ ...clubForm, nom: e.target.value })}
                            className="pl-10"
                            placeholder="Ex: Golf de Biarritz"
                          />
                        </div>
                      </div>
                      <div className="grid gap-6 md:grid-cols-2">
                        <div>
                          <Label className="text-slate-900 font-medium">Logo du club</Label>
                          <div className="mt-2 flex items-center gap-3">
                            {clubForm.logo ? (
                              <Image
                                src={clubForm.logo}
                                alt="Logo du club"
                                width={56}
                                height={56}
                                className="h-14 w-14 rounded-2xl border border-white/20 bg-slate-50/80 object-contain shadow-sm backdrop-blur-md"
                              />
                            ) : (
                              <div className="flex h-14 w-14 items-center justify-center rounded-2xl border border-white/20 bg-slate-50/80 text-xs text-slate-500 shadow-sm backdrop-blur-md">
                                Logo
                              </div>
                            )}
                            <div className="flex-1 space-y-2">
                              <Input
                                type="file"
                                accept="image/*"
                                onChange={handleLogoUpload}
                                disabled={logoUploading}
                              />
                              {clubForm.logo && (
                                <Button
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setClubForm({ ...clubForm, logo: "" })}
                                >
                                  Retirer le logo
                                </Button>
                              )}
                            </div>
                          </div>
                        </div>
                        <div>
                          <Label className="text-slate-900 font-medium">Couleur primaire</Label>
                          <div className="mt-2 flex items-center gap-3">
                            <input
                              type="color"
                              value={clubForm.primary_color}
                              onChange={(e) =>
                                setClubForm({ ...clubForm, primary_color: e.target.value })
                              }
                              className="h-10 w-16 rounded-2xl border border-white/20 bg-slate-50/80 shadow-sm backdrop-blur-md transition-all duration-300"
                            />
                            <Input
                              value={clubForm.primary_color}
                              onChange={(e) =>
                                setClubForm({ ...clubForm, primary_color: e.target.value })
                              }
                              className="max-w-[140px]"
                            />
                          </div>
                          <p className="text-xs text-slate-500 mt-1">
                            Teinte appliquée aux actions clés et à la page de signalement.
                          </p>
                        </div>
                      </div>

                      <Button
                        onClick={handleSaveClub}
                        disabled={saving}
                        className="bg-[var(--brand-color)] text-white hover:bg-[var(--brand-color)]/92 disabled:opacity-50"
                      >
                        {saving ? (
                          <>
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            Enregistrement...
                          </>
                        ) : (
                          "Enregistrer les modifications"
                        )}
                      </Button>
                    </>
                  )}
                </CardContent>
              </Card>
            </motion.div>
          </div>
        </main>
      </div>
    </motion.div>
  )
}
