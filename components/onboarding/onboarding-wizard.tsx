"use client"

import { useState, useEffect } from "react"
import { useRouter } from "next/navigation"
import { motion, AnimatePresence } from "framer-motion"
import { Button } from "@/components/ui/button"
import { useToast } from "@/components/ui/use-toast"
import { CheckCircle2, ChevronRight, ChevronLeft, Sparkles } from "lucide-react"
import { PolesManager } from "@/components/admin/poles-manager"
import { CoursesManager } from "@/components/admin/courses-manager"
import { CategoriesManager } from "@/components/admin/categories-manager"
import { LocationsManager } from "@/components/admin/locations-manager"
import { StaffManager } from "@/components/admin/staff-manager"
import { OnboardingHelp } from "@/components/onboarding/onboarding-help"
import { OnboardingLogoStep } from "@/components/onboarding/onboarding-logo-step"
import { createClient } from "@/lib/supabase/client"

interface OnboardingWizardProps {
  clubId: string
  golfName: string
}

const STEPS = [
  { id: "logo", title: "Logo", description: "Personnalisez votre golf avec votre logo" },
  { id: "poles", title: "Pôles", description: "Définissez les domaines d'activité de votre établissement" },
  { id: "parcours", title: "Parcours", description: "Ajoutez vos parcours (Bleu, Rouge, Jaune...)" },
  { id: "categories", title: "Catégories", description: "Types de problèmes (Gazon, Arrosage, Vestiaires...)" },
  { id: "locations", title: "Lieux", description: "Emplacements précis (Vestiaire A, Toilettes Hommes...)" },
  { id: "staff", title: "Équipe", description: "Membres du staff qui gèrent les incidents" },
] as const

export function OnboardingWizard({ clubId, golfName }: OnboardingWizardProps) {
  const [currentStep, setCurrentStep] = useState(0)
  const [isFinishing, setIsFinishing] = useState(false)
  const [poleCount, setPoleCount] = useState(0)
  const [canProceed, setCanProceed] = useState(false)
  const [clubLogo, setClubLogo] = useState<string | null>(null)
  const [polePrefill, setPolePrefill] = useState<{ name: string; label: string } | null>(null)
  const router = useRouter()
  const { toast } = useToast()

  const handlePoleExampleClick = (value: string) => {
    const name = value.replace(/\s+/g, "_").replace(/-/g, "_").toUpperCase()
    setPolePrefill({ name, label: value })
    toast({
      title: "Exemple prêt",
      description: 'Cliquez sur « Ajouter un pôle » pour le remplir automatiquement.',
    })
  }

  const checkPoleCount = async () => {
    const supabase = createClient()
    const { count } = await supabase
      .from("poles")
      .select("id", { count: "exact", head: true })
      .eq("club_id", clubId)
      .eq("is_active", true)
    setPoleCount(count ?? 0)
    setCanProceed((count ?? 0) >= 1)
  }

  const fetchClubLogo = async () => {
    const supabase = createClient()
    const { data } = await supabase.from("clubs").select("logo").eq("id", clubId).single()
    setClubLogo(data?.logo ?? null)
  }

  useEffect(() => {
    fetchClubLogo()
  }, [clubId])

  useEffect(() => {
    if (currentStep === 1) {
      checkPoleCount()
      const interval = setInterval(checkPoleCount, 2000)
      return () => clearInterval(interval)
    }
  }, [currentStep, clubId])

  const handleNext = async () => {
    if (currentStep === 1 && !canProceed) {
      toast({
        title: "Au moins un pôle requis",
        description: "Ajoutez au moins un pôle pour continuer.",
        variant: "destructive",
      })
      return
    }
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((s) => s + 1)
    } else {
      setIsFinishing(true)
      setTimeout(() => {
        router.push("/")
        router.refresh()
      }, 1800)
    }
  }

  const handleBack = () => {
    if (currentStep > 0) setCurrentStep((s) => s - 1)
  }

  const step = STEPS[currentStep]
  const stepId = step.id
  const isLastStep = currentStep === STEPS.length - 1

  if (isFinishing) {
    return (
      <motion.div
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 via-teal-50/30 to-slate-50 p-8"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: "spring", damping: 15, stiffness: 200 }}
          className="mb-6 flex h-24 w-24 items-center justify-center rounded-full bg-emerald-100"
        >
          <CheckCircle2 className="h-14 w-14 text-emerald-600" />
        </motion.div>
        <motion.h2
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="text-2xl font-bold text-slate-900"
        >
          Configuration terminée !
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.35 }}
          className="mt-2 text-slate-600"
        >
          Redirection vers votre dashboard...
        </motion.p>
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: 120 }}
          transition={{ delay: 0.5, duration: 0.8 }}
          className="mt-6 h-1 overflow-hidden rounded-full bg-emerald-200"
        >
          <div className="h-full w-full animate-pulse bg-emerald-500" />
        </motion.div>
      </motion.div>
    )
  }

  return (
    <div className="min-h-screen flex flex-col bg-gradient-to-br from-slate-50 via-emerald-50/30 to-teal-50/20">
      {/* Header */}
      <div className="border-b border-slate-200/80 bg-white/90 backdrop-blur-md sticky top-0 z-20 shadow-sm">
        <div className="max-w-4xl mx-auto px-6 py-5">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h1 className="text-xl font-bold text-slate-900">
                Configuration de {golfName}
              </h1>
              <p className="mt-0.5 text-sm text-slate-600">
                Étape {currentStep + 1} sur {STEPS.length} — {step.title}
              </p>
            </div>
            <div className="flex items-center gap-1.5">
              {STEPS.map((s, i) => (
                <div
                  key={s.id}
                  title={s.title}
                  className={`h-2 rounded-full transition-all ${
                    i < currentStep
                      ? "w-6 bg-emerald-500"
                      : i === currentStep
                      ? "w-8 bg-emerald-600"
                      : "w-2 bg-slate-200"
                  }`}
                />
              ))}
            </div>
          </div>
          <p className="mt-2 text-sm text-slate-500">{step.description}</p>
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 max-w-4xl w-full mx-auto px-6 py-8 overflow-y-auto">
        <AnimatePresence mode="wait">
          <motion.div
            key={stepId}
            initial={{ opacity: 0, x: 24 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: -24 }}
            transition={{ duration: 0.25, ease: "easeOut" }}
            className="space-y-8"
          >
            <OnboardingHelp stepId={stepId} />

            {stepId === "logo" && (
              <OnboardingLogoStep
                clubId={clubId}
                golfName={golfName}
                currentLogo={clubLogo}
                onLogoUpdated={() => fetchClubLogo()}
              />
            )}
            {stepId === "poles" && (
              <PolesManager
                clubId={clubId}
                prefill={polePrefill ?? undefined}
                onPrefillUsed={() => setPolePrefill(null)}
              />
            )}
            {stepId === "parcours" && <CoursesManager clubId={clubId} />}
            {stepId === "categories" && <CategoriesManager clubId={clubId} />}
            {stepId === "locations" && <LocationsManager clubId={clubId} />}
            {stepId === "staff" && <StaffManager clubId={clubId} />}
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Footer */}
      <div className="border-t border-slate-200/80 bg-white/90 backdrop-blur-md sticky bottom-0 z-20 shadow-[0_-4px_6px_-1px_rgba(0,0,0,0.05)]">
        <div className="max-w-4xl mx-auto px-6 py-4">
          <div className="flex items-center justify-between gap-4">
            <Button
              variant="outline"
              onClick={handleBack}
              disabled={currentStep === 0}
              className="border-slate-200 hover:bg-slate-50"
            >
              <ChevronLeft className="mr-2 h-4 w-4" />
              Retour
            </Button>

            <div className="flex items-center gap-2 text-sm text-slate-500">
              {currentStep === 1 && poleCount > 0 && (
                <span className="flex items-center gap-1.5 text-emerald-600">
                  <CheckCircle2 className="h-4 w-4" />
                  {poleCount} pôle{poleCount > 1 ? "s" : ""} ajouté{poleCount > 1 ? "s" : ""}
                </span>
              )}
            </div>

            <Button
              onClick={handleNext}
              className="bg-emerald-600 hover:bg-emerald-700 shadow-lg shadow-emerald-500/25"
              disabled={currentStep === 1 && !canProceed}
            >
              {isLastStep ? (
                <>
                  Terminer la configuration
                  <Sparkles className="ml-2 h-4 w-4" />
                </>
              ) : (
                <>
                  Suivant
                  <ChevronRight className="ml-2 h-4 w-4" />
                </>
              )}
            </Button>
          </div>
        </div>
      </div>
    </div>
  )
}
