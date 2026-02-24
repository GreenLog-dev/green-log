import Link from "next/link"
import { Logo } from "@/components/Logo"

export const metadata = {
  title: "Conditions générales d'utilisation - GreenLog",
  description: "Conditions générales d'utilisation du service GreenLog.",
}

export default function CGUPage() {
  return (
    <div className="mx-auto max-w-3xl px-6 py-12">
      <Link href="/" className="inline-flex items-center gap-2 text-slate-600 hover:text-slate-900">
        <Logo className="h-8 w-8" />
        <span className="font-medium">GreenLog</span>
      </Link>

      <h1 className="mt-12 text-3xl font-bold text-slate-900">
        Conditions générales d&apos;utilisation
      </h1>
      <p className="mt-2 text-sm text-slate-500">Dernière mise à jour : février 2025</p>

      <div className="mt-10 space-y-8 text-slate-700">
        <section>
          <h2 className="text-xl font-semibold text-slate-900">1. Objet</h2>
          <p className="mt-2">
            Les présentes Conditions générales d&apos;utilisation (CGU) régissent l&apos;accès et
            l&apos;utilisation du service GreenLog, plateforme de gestion des incidents et de la
            maintenance terrain pour les golfs. En accédant au service, vous acceptez ces CGU.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">2. Description du service</h2>
          <p className="mt-2">
            GreenLog permet aux établissements golfiques de centraliser les signalements d&apos;incidents
            (via interface web et WhatsApp), d&apos;assigner des tâches aux équipes et de suivre l&apos;état
            des interventions. L&apos;accès est réservé aux utilisateurs autorisés (managers, super-admin).
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">3. Comptes et accès</h2>
          <p className="mt-2">
            L&apos;accès au service est soumis à la création d&apos;un compte ou à une invitation par un
            super-administrateur. Vous êtes responsable de la confidentialité de vos identifiants.
            En cas d&apos;essai ou d&apos;offre promotionnelle, les modalités vous seront communiquées
            séparément ; la désactivation d&apos;un compte ou d&apos;un golf peut être effectuée manuellement
            par l&apos;équipe GreenLog.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">4. Données et confidentialité</h2>
          <p className="mt-2">
            Les données que vous saisissez dans GreenLog sont traitées conformément à notre politique
            de confidentialité et au règlement général sur la protection des données (RGPD). Nous
            nous engageons à ne pas vendre vos données à des tiers. Pour plus de détails, consultez
            notre page{" "}
            <Link href="/legal/confidentialite" className="text-emerald-600 underline hover:no-underline">
              Politique de confidentialité
            </Link>
            .
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">5. Responsabilité</h2>
          <p className="mt-2">
            GreenLog met en œuvre des moyens raisonnables pour assurer la disponibilité et la
            sécurité du service. Nous ne pouvons toutefois pas garantir une disponibilité
            ininterrompue. L&apos;utilisation du service est à vos propres risques dans le cadre
            des fonctionnalités fournies.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">6. Modifications</h2>
          <p className="mt-2">
            Nous nous réservons le droit de modifier ces CGU. Les utilisateurs seront informés des
            changements substantiels par email ou via une notification dans le service. La
            poursuite de l&apos;utilisation après modification vaut acceptation des nouvelles CGU.
          </p>
        </section>

        <section>
          <h2 className="text-xl font-semibold text-slate-900">7. Contact</h2>
          <p className="mt-2">
            Pour toute question relative aux présentes CGU :{" "}
            <Link href="/" className="text-emerald-600 underline hover:no-underline">
              Contactez-nous
            </Link>
            .
          </p>
        </section>
      </div>

      <div className="mt-12 border-t border-slate-200 pt-6 text-center text-sm text-slate-500">
        <Link href="/login" className="text-emerald-600 hover:underline">
          Retour à la connexion
        </Link>
        {" · "}
        <Link href="/legal/confidentialite" className="text-emerald-600 hover:underline">
          Confidentialité
        </Link>
      </div>
    </div>
  )
}
