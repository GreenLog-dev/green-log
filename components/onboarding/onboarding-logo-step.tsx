"use client"

import { useState, ChangeEvent } from "react"
import { motion } from "framer-motion"
import { Upload, ImageIcon, Loader2, CheckCircle2 } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import { createClient } from "@/lib/supabase/client"

interface OnboardingLogoStepProps {
  clubId: string
  golfName: string
  currentLogo?: string | null
  onLogoUpdated?: (url: string) => void
}

export function OnboardingLogoStep({
  clubId,
  golfName,
  currentLogo,
  onLogoUpdated,
}: OnboardingLogoStepProps) {
  const [logo, setLogo] = useState<string | null>(currentLogo ?? null)
  const [uploading, setUploading] = useState(false)
  const { toast } = useToast()

  const handleLogoUpload = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !clubId) return

    if (file.size > 5 * 1024 * 1024) {
      toast({
        title: "Fichier trop volumineux",
        description: "Maximum 5 Mo. Privilégiez PNG ou JPG.",
        variant: "destructive",
      })
      return
    }

    const allowed = ["image/jpeg", "image/png", "image/webp"]
    if (!allowed.includes(file.type)) {
      toast({
        title: "Format non supporté",
        description: "Utilisez PNG, JPG ou WebP.",
        variant: "destructive",
      })
      return
    }

    try {
      setUploading(true)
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
      setLogo(newLogo)
      onLogoUpdated?.(newLogo)

      toast({
        title: "Logo enregistré",
        description: "Il apparaîtra dans votre interface.",
      })
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible d'uploader le logo.",
        variant: "destructive",
      })
    } finally {
      setUploading(false)
    }
  }

  const handleRemove = () => {
    setLogo(null)
    onLogoUpdated?.("")
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-6"
    >
      <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-slate-200 bg-slate-50/50 p-12 transition-colors hover:border-emerald-300 hover:bg-emerald-50/30">
        <input
          type="file"
          id="logo-upload"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={handleLogoUpload}
          disabled={uploading}
        />

        {logo ? (
          <div className="flex flex-col items-center gap-4">
            <div className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <img
                src={logo}
                alt="Logo"
                className="h-32 w-32 object-contain"
              />
            </div>
            <div className="flex gap-3">
              <label
                htmlFor="logo-upload"
                className="flex cursor-pointer items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-emerald-700 disabled:opacity-50"
              >
                {uploading ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Upload className="h-4 w-4" />
                )}
                {uploading ? "Upload..." : "Changer"}
              </label>
              <button
                type="button"
                onClick={handleRemove}
                className="rounded-lg border border-slate-200 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100"
              >
                Retirer
              </button>
            </div>
            <p className="flex items-center gap-2 text-sm text-emerald-700">
              <CheckCircle2 className="h-4 w-4" />
              Logo prêt
            </p>
          </div>
        ) : (
          <label
            htmlFor="logo-upload"
            className="flex cursor-pointer flex-col items-center gap-3 transition-opacity hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <div className="flex h-20 w-20 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-600">
              {uploading ? (
                <Loader2 className="h-10 w-10 animate-spin" />
              ) : (
                <ImageIcon className="h-10 w-10" />
              )}
            </div>
            <div className="text-center">
              <p className="font-medium text-slate-900">
                {uploading ? "Upload en cours..." : "Cliquez pour télécharger votre logo"}
              </p>
              <p className="mt-1 text-sm text-slate-500">
                PNG, JPG ou WebP • max 5 Mo
              </p>
            </div>
          </label>
        )}
      </div>

      <p className="text-center text-sm text-slate-500">
        Cette étape est optionnelle. Vous pourrez ajouter votre logo plus tard dans Paramètres.
      </p>
    </motion.div>
  )
}
