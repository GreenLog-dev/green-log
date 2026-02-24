  "use client"

import { motion } from "framer-motion"
import { Lightbulb, Copy, ChevronRight, Sparkles } from "lucide-react"
import { useToast } from "@/components/ui/use-toast"
import { Button } from "@/components/ui/button"

type StepId = "logo" | "poles" | "parcours" | "categories" | "locations" | "staff"

interface ExampleChip {
  label: string
  value?: string
  hint?: string
}

interface OnboardingHelpProps {
  stepId: StepId
  onExampleClick?: (value: string) => void
}

const HELP_CONFIG: Record<
  StepId,
  {
    title: string
    explanation: string
    examples: ExampleChip[]
    proTip?: string
    quickTip?: string
  }
> = {
  logo: {
    title: "Personnalisez votre golf",
    explanation:
      "Téléchargez le logo de votre établissement. Il apparaîtra dans la sidebar, les rapports et les notifications. Format PNG, JPG ou WebP (max 5 Mo).",
    examples: [],
    proTip: "Un logo carré ou avec fond transparent donne le meilleur rendu.",
    quickTip: "Vous pourrez le modifier plus tard dans Paramètres.",
  },
  poles: {
    title: "Qu'est-ce qu'un pôle ?",
    explanation:
      "Un pôle regroupe les incidents d'un domaine d'activité. C'est la première brique de votre organisation. Chaque pôle peut avoir ses propres parcours, catégories et équipes.",
    examples: [
      { label: "Exploitation Terrain", value: "Exploitation Terrain", hint: "Terrain, parcours, greens" },
      { label: "Bâtiments & Hospitality", value: "Bâtiments & Hospitality", hint: "Club-house, vestiaires, restaurant" },
      { label: "Technique", value: "Technique", hint: "Maintenance, arrosage, électricité" },
      { label: "Infrastructures", value: "Infrastructures & Accès", hint: "Parking, accès, voiries" },
    ],
    proTip: "Commencez par 2-4 pôles. Vous pourrez en ajouter d'autres plus tard.",
    quickTip: "Nom = identifiant technique • Libellé = affiché partout (sidebar, WhatsApp...).",
  },
  parcours: {
    title: "Vos parcours de golf",
    explanation:
      "Listez ici tous vos parcours (Bleu, Rouge, Jaune...) avec le nombre de trous. Cela permet de signaler un incident précisément (« Trou 7 du parcours Bleu ») via WhatsApp.",
    examples: [
      { label: "Bleu - 18 trous", value: "Bleu", hint: "18 trous" },
      { label: "Rouge - 18 trous", value: "Rouge", hint: "18 trous" },
      { label: "Jaune - 9 trous", value: "Jaune", hint: "9 trous" },
      { label: "Compact - 6 trous", value: "Compact", hint: "6 trous" },
    ],
    proTip: "Si vous n'avez pas de parcours (ex. bâtiments uniquement), vous pouvez passer cette étape.",
    quickTip: "Associez chaque parcours à un pôle (ex. Exploitation Terrain).",
  },
  categories: {
    title: "Catégories = types de problèmes",
    explanation:
      "Les catégories définissent le type d'incident : Gazon, Arrosage, Vestiaires, Toilettes... Chaque catégorie est rattachée à un pôle. Elles apparaissent dans le formulaire de signalement et sur WhatsApp.",
    examples: [
      { label: "Gazon", value: "Gazon", hint: "Pelouse, greens, dégâts" },
      { label: "Arrosage", value: "Arrosage", hint: "Sprinklers, fuites" },
      { label: "Vestiaires", value: "Vestiaires", hint: "Casiers, douches" },
      { label: "Toilettes", value: "Toilettes", hint: "Bloc sanitaire" },
      { label: "Restaurant", value: "Restaurant", hint: "Cuisine, salle" },
      { label: "Électricité", value: "Électricité", hint: "Panne, éclairage" },
    ],
    proTip: "Une catégorie par type de problème. Lieux (Vestiaire A, B, C) = étape suivante.",
    quickTip: "Choisissez une priorité par défaut (Moyenne convient souvent).",
  },
  locations: {
    title: "Lieux = emplacements précis",
    explanation:
      "Les lieux précisent où se situe le problème. Vestiaire A, Vestiaire B, Toilettes Hommes, Restaurant Terrasse... Chaque lieu est lié à une catégorie (ex. Vestiaires → Vestiaire A, B, C).",
    examples: [
      { label: "Vestiaire A", value: "Vestiaire A" },
      { label: "Vestiaire B", value: "Vestiaire B" },
      { label: "Toilettes Hommes", value: "Toilettes Hommes" },
      { label: "Toilettes Femmes", value: "Toilettes Femmes" },
      { label: "Restau Terrasse", value: "Restaurant Terrasse" },
      { label: "Cuisine", value: "Cuisine" },
    ],
    proTip: "Un code unique est généré par lieu. Vous pourrez imprimer des QR codes plus tard pour signalement sur place.",
    quickTip: "Sélectionnez d'abord la catégorie, puis la sous-catégorie (créée auto si vide).",
  },
  staff: {
    title: "Qui gère les incidents ?",
    explanation:
      "Ajoutez les membres du staff qui recevront les signalements et pourront les traiter. Indiquez leur numéro WhatsApp pour les notifications. Ils recevront un lien magique par message pour gérer les incidents sans se connecter.",
    examples: [
      { label: "Greenkeeper", value: "Greenkeeper" },
      { label: "Responsable terrain", value: "Responsable terrain" },
      { label: "Technicien maintenance", value: "Technicien maintenance" },
      { label: "Gérant club-house", value: "Gérant club-house" },
    ],
    proTip: "Associez chaque membre à un pôle. Ils ne recevront que les incidents de leur pôle.",
    quickTip: "Numéro au format international : +33612345678",
  },
}

export function OnboardingHelp({ stepId, onExampleClick }: OnboardingHelpProps) {
  const config = HELP_CONFIG[stepId]
  const { toast } = useToast()

  const handleExampleClick = (chip: ExampleChip) => {
    const value = chip.value ?? chip.label
    if (onExampleClick) {
      onExampleClick(value)
    } else {
      navigator.clipboard.writeText(value)
      toast({
        title: "Exemple copié",
        description: `"${value}" — collez-le dans le champ`,
      })
    }
  }

  if (!config) return null

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="mb-8 rounded-2xl border border-emerald-200/60 bg-gradient-to-br from-emerald-50/80 to-white p-6 shadow-sm"
    >
      <div className="flex items-start gap-3">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-emerald-100 text-emerald-600">
          <Lightbulb className="h-5 w-5" />
        </div>
        <div className="min-w-0 flex-1 space-y-4">
          <div>
            <h3 className="font-semibold text-slate-900">{config.title}</h3>
            <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{config.explanation}</p>
          </div>

          {config.examples.length > 0 && (
            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-medium uppercase tracking-wide text-emerald-700">
                <Sparkles className="h-3.5 w-3.5" />
                Exemples pour vous inspirer
              </p>
              <div className="flex flex-wrap gap-2">
                {config.examples.map((chip) => (
                  <Button
                    key={chip.label}
                    type="button"
                    variant="outline"
                    size="sm"
                    title={chip.hint ? `Ex: ${chip.hint}` : "Cliquer pour copier"}
                    className="h-8 gap-1.5 rounded-lg border-emerald-200 bg-white px-3 text-sm font-medium text-slate-700 shadow-sm transition-all hover:border-emerald-400 hover:bg-emerald-50 hover:text-emerald-800"
                    onClick={() => handleExampleClick(chip)}
                  >
                    <Copy className="h-3.5 w-3.5 text-emerald-500" />
                    {chip.label}
                  </Button>
                ))}
              </div>
            </div>
          )}

          {config.proTip && (
            <div className="flex gap-2 rounded-lg bg-amber-50/80 p-3 text-sm text-amber-900">
              <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-amber-500" />
              <span>{config.proTip}</span>
            </div>
          )}

          {config.quickTip && (
            <p className="text-xs text-slate-500">{config.quickTip}</p>
          )}
        </div>
      </div>
    </motion.div>
  )
}
