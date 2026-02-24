"use client"

import { useEffect, useMemo, useState } from "react"
import { useParams, useSearchParams } from "next/navigation"
import { motion } from "framer-motion"
import { AlertTriangle, CheckCircle2, Loader2, MapPin } from "lucide-react"

import { Button } from "@/components/ui/button"
import { Textarea } from "@/components/ui/textarea"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { Skeleton } from "@/components/ui/skeleton"
import { Toaster } from "@/components/ui/toaster"
import { useToast } from "@/components/ui/use-toast"
import { createClient } from "@/lib/supabase/client"
import { Category, Location, Priority, Subcategory } from "@/lib/types"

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

const applyBrandColor = (color: string) => {
  const safe = color || "#064e3b"
  document.documentElement.style.setProperty("--brand-color", safe)
  document.documentElement.style.setProperty("--primary", hexToHsl(safe))
}

type LocationContext = {
  location: Location
  subcategory: Subcategory | null
  category: Category | null
  courseId: string | null
  poleName: string | null
}

const normalizePriority = (priority?: string | null) =>
  (priority || "").toString().toUpperCase() as Priority

export default function ReportPage() {
  const params = useParams<{ code: string }>()
  const searchParams = useSearchParams()
  const [context, setContext] = useState<LocationContext | null>(null)
  const [loading, setLoading] = useState(true)
  const [submitting, setSubmitting] = useState(false)
  const [description, setDescription] = useState("")
  const [priority, setPriority] = useState<Priority>("Medium")
  const [notFound, setNotFound] = useState(false)
  const { toast } = useToast()

  const code = useMemo(() => params?.code as string, [params])
  const prefilledPole = useMemo(() => searchParams?.get("pole") || "", [searchParams])
  const prefilledLocation = useMemo(() => searchParams?.get("location") || "", [searchParams])

  useEffect(() => {
    applyBrandColor("#064e3b")
  }, [])

  useEffect(() => {
    if (!code) return
    fetchContext(code)
  }, [code])

  const fetchContext = async (qrCode: string) => {
    try {
      setLoading(true)
      setNotFound(false)
      const supabase = createClient()

      const { data: loc, error: locError } = await supabase
        .from("locations")
        .select("*")
        .eq("code", qrCode)
        .eq("is_active", true)
        .single()

      if (locError || !loc) {
        setNotFound(true)
        return
      }

      const { data: subcat } = await supabase
        .from("subcategories")
        .select("*")
        .eq("id", loc.subcategory_id)
        .single()

      const { data: cat } = subcat
        ? await supabase
            .from("categories")
            .select("*")
            .eq("id", subcat.category_id)
            .single()
        : { data: null }

      const { data: poleRow } = cat?.pole_id
        ? await supabase
            .from("poles")
            .select("name")
            .eq("id", cat.pole_id)
            .single()
        : { data: null }

      const clubIdFromLoc = loc.club_id
      const { data: clubBrand } = clubIdFromLoc
        ? await supabase
            .from("clubs")
            .select("primary_color")
            .eq("id", clubIdFromLoc)
            .single()
        : { data: null }

      if (clubBrand?.primary_color) {
        applyBrandColor(clubBrand.primary_color)
      }

      const courseResult = clubIdFromLoc
        ? await supabase
            .from("courses")
            .select("id")
            .eq("club_id", clubIdFromLoc)
            .eq("is_active", true)
            .order("created_at", { ascending: true })
            .limit(1)
            .maybeSingle()
        : { data: null }
      const course = courseResult?.data

      setContext({
        location: prefilledLocation ? { ...loc, name: prefilledLocation } : loc,
        subcategory: subcat || null,
        category: cat || null,
        courseId: course?.id || null,
        poleName: prefilledPole || poleRow?.name || cat?.pole || null,
      })

      if (cat?.default_priority) {
        setPriority(cat.default_priority)
      }
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!context) return
    if (!description.trim()) {
      toast({
        title: "Description requise",
        description: "Merci de décrire brièvement le problème.",
        variant: "destructive",
      })
      return
    }
    const holeNumber = (() => {
      const match = context.location.name.match(/Trou\s*(\d+)/i)
      return match ? parseInt(match[1]) : null
    })()

    const isSportif = (context.poleName || "").toUpperCase() === "SPORTIF"
    setSubmitting(true)
    const supabase = createClient()
    const selectedPriority = priority || context.category?.default_priority || "Medium"

    try {
      const computedLoop =
        isSportif && holeNumber
          ? holeNumber > 9
            ? "Retour"
            : "Aller"
          : null

      const clubIdFromLoc = context.location.club_id
      if (!clubIdFromLoc) {
        throw new Error("Lieu non associé à un club")
      }
      const { error } = await supabase.from("incidents").insert({
        club_id: clubIdFromLoc,
            course_id: isSportif ? context.courseId : null,
        hole_number: isSportif && holeNumber ? holeNumber : null,
        loop: computedLoop,
        category: context.category?.name || "Autre",
        category_id: context.category?.id || null,
        subcategory_id: context.subcategory?.id || null,
        location_id: context.location.id,
        description,
        priority: selectedPriority,
        status: "OPEN",
        reported_by: "qr",
        location: context.location.name,
        pole: context.poleName || null,
        pole_id: context.category?.pole_id || null, // Récupérer pole_id depuis la catégorie
        // Laisser le trigger générer systématiquement un ticket_code
        ticket_code: null,
      })

      if (error) throw error

      toast({
        title: "Signalement envoyé",
        description: "L'équipe a été notifiée pour ce lieu.",
      })
      setDescription("")
    } catch (error: any) {
      toast({
        title: "Erreur",
        description: error.message || "Impossible d'envoyer le signalement.",
        variant: "destructive",
      })
    } finally {
      setSubmitting(false)
    }
  }

  const priorityOptions: Priority[] = ["Low", "Medium", "High", "Critical"]

  if (notFound) {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center px-4">
        <div className="max-w-sm w-full rounded-2xl border border-slate-200 bg-white p-6 text-center shadow-sm">
          <AlertTriangle className="mx-auto h-10 w-10 text-amber-500" />
          <h1 className="mt-3 text-lg font-semibold text-slate-900">
            QR code invalide
          </h1>
          <p className="mt-1 text-sm text-slate-500">
            Aucun lieu actif ne correspond à ce QR code.
          </p>
        </div>
        <Toaster />
      </div>
    )
  }

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.2 }}
      className="min-h-screen bg-slate-50 px-4 py-6"
    >
      <div className="mx-auto w-full max-w-xl space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-emerald-700">
              GreenLog · Signalement mobile
            </p>
            <h1 className="text-xl font-bold text-slate-900">Signaler un incident</h1>
          </div>
          <div className="flex h-10 w-10 items-center justify-center rounded-full bg-emerald-50 text-emerald-700">
            <CheckCircle2 className="h-5 w-5" />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          {loading || !context ? (
            <div className="space-y-3">
              <Skeleton className="h-5 w-1/2" />
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-24 w-full" />
            </div>
          ) : (
            <>
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-emerald-50 text-emerald-700">
                  <MapPin className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-xs uppercase tracking-wide text-slate-500">Lieu</p>
                  <p className="text-lg font-semibold text-slate-900">{context.location.name}</p>
                  <p className="text-sm text-slate-500">
                    {context.category?.name ?? "Catégorie inconnue"} · {context.subcategory?.name ?? "Sous-catégorie"}
                  </p>
                  {context.location.tag && (
                    <span className="mt-2 inline-block rounded-full bg-slate-100 px-2 py-1 text-xs text-slate-700">
                      {context.location.tag}
                    </span>
                  )}
                </div>
              </div>

              <form className="mt-6 space-y-4" onSubmit={handleSubmit}>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">
                    Description <span className="text-amber-600">*</span>
                  </label>
                  <Textarea
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                    placeholder="Décrivez ce que vous voyez..."
                    rows={4}
                    className="resize-none"
                  />
                </div>

                <div className="space-y-2">
                  <label className="text-sm font-medium text-slate-700">Priorité</label>
                  <Select value={priority} onValueChange={(value) => setPriority(value as Priority)}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {priorityOptions.map((p) => (
                        <SelectItem key={p} value={p}>
                          {p}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>

                <Button
                  type="submit"
                  disabled={submitting}
                  className="w-full bg-[var(--brand-color)] text-white hover:opacity-90"
                >
                  {submitting ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Envoi en cours...
                    </>
                  ) : (
                    "Envoyer le signalement"
                  )}
                </Button>
              </form>
            </>
          )}
        </div>
      </div>
      <Toaster />
    </motion.div>
  )
}
