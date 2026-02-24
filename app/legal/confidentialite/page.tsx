import Link from "next/link"
import { Logo } from "@/components/Logo"

export const metadata = {
  title: "Politique de confidentialité - GreenLog",
  description: "Politique de confidentialité et protection des données GreenLog.",
}

export default function ConfidentialitePage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900">
        <Logo className="h-8 w-8" />
        <span className="font-medium">GreenLog</span>
      </Link>

      <h1 className="mt-12 text-3xl font-bold text-slate-900">
        Politique de confidentialité
      </h1>
      <p className="mt-2 text-sm text-slate-500">Dernière mise à jour : février 2025</p>

      <div className="mt-10 space-y-8 text-slate-700">
        <section>
          <h2 className="text-xl font-semibold text-slate-900">1. Responsable du traitement</h2>
          <p className="mt-2">
            Le service GreenLog est opéré par l&apos;équipe GreenLog. Pour toute question relative
            à la protection des données, vous pouvez nous contacter via la page de contact du site.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">2. Données collectées</h2>
          <p className="mt-2">
            Nous collectons les données nécessaires au fonctionnement du service : identifiants de
            connexion (email, mot de passe hashé), nom affiché, rôle (manager, super-admin),
            rattachement à un golf ou un club, et les données métier que vous saisissez (incidents,
            catégories, lieux, parcours, équipes, etc.). Les échanges WhatsApp liés aux
            signalements peuvent être traités pour fournir la fonctionnalité de signalement.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">3. Finalités et bases légales</h2>
          <p className="mt-2">
            Les données sont traitées pour l&apos;exécution du contrat (fourniture du service),
            la gestion des comptes, le support technique et, le cas échéant, le respect d&apos;obligations
            légales. Les logs d&apos;audit (actions des super-administrateurs) sont conservés pour
            la sécurité et la traçabilité.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">4. Durée de conservation</h2>
          <p className="mt-2">
            Les données de compte et les données métier sont conservées tant que le compte ou le
            golf est actif. En cas de désactivation ou de résiliation, nous pouvons conserver
            certaines données pour la durée des obligations légales ou contractuelles (facturation,
            litiges). Les logs d&apos;audit peuvent être conservés pour une durée limitée définie
            en interne.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">5. Vos droits (RGPD)</h2>
          <p className="mt-2">
            Vous disposez d&apos;un droit d&apos;accès, de rectification, d&apos;effacement, de
            limitation du traitement et de portabilité de vos données, ainsi que du droit de vous
            opposer à un traitement. Pour exercer ces droits, contactez-nous. Vous avez également
            le droit d&apos;introduire une réclamation auprès de la CNIL.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">6. Sous-traitants et sécurité</h2>
          <p className="mt-2">
            Nous nous appuyons sur des sous-traitants reconnus (hébergement, base de données,
            envoi d&apos;emails, messagerie) pour lesquels des mesures contractuelles et techniques
            sont en place. Nous mettons en œuvre des mesures appropriées pour protéger vos données
            contre l&apos;accès non autorisé, la perte ou l&apos;altération.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">7. Modifications</h2>
          <p className="mt-2">
            Cette politique peut être mise à jour. La date de dernière mise à jour est indiquée en
            haut de page. Nous vous invitons à la consulter régulièrement.
          </p>
        </section>
      </div>

      <div className="mt-12 border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
        <Link href="/login" className="text-emerald-600 hover:underline">
          Retour à la connexion
        </Link>
        {" · "}
        <Link href="/legal/cgu" className="text-emerald-600 hover:underline">
          CGU
        </Link>
      </div>
    </div>
  )
}
