"use client"

import { useMemo, useState } from "react"
import Link from "next/link"
import { motion } from "framer-motion"
import { Mail, MessageSquareText, Phone, Send, User2 } from "lucide-react"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { Textarea } from "@/components/ui/textarea"
import { useToast } from "@/components/ui/use-toast"
import { Logo } from "@/components/Logo"

type ContactPayload = {
  name: string
  email: string
  subject: string
  message: string
  company?: string
  phone?: string
  website?: string // honeypot
}

export default function ContactPage() {
  const { toast } = useToast()
  const [loading, setLoading] = useState(false)
  const [form, setForm] = useState<ContactPayload>({
    name: "",
    email: "",
    subject: "",
    message: "",
    company: "",
    phone: "",
    website: "",
  })

  const canSubmit = useMemo(() => {
    return (
      form.name.trim().length >= 2 &&
      form.email.trim().includes("@") &&
      form.subject.trim().length >= 3 &&
      form.message.trim().length >= 10 &&
      !loading
    )
  }, [form, loading])

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!canSubmit) return
    setLoading(true)
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      })
      if (!res.ok) {
        const err = await res.json().catch(() => null)
        throw new Error(err?.error || "Impossible d’envoyer le message.")
      }

      toast({
        title: "Message envoyé",
        description: "On revient vers vous très vite.",
      })
      setForm({
        name: "",
        email: "",
        subject: "",
        message: "",
        company: "",
        phone: "",
        website: "",
      })
    } catch (error) {
      toast({
        title: "Envoi impossible",
        description: error instanceof Error ? error.message : "Une erreur est survenue.",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-[#020617]">
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(16,185,129,0.14),transparent_45%),radial-gradient(circle_at_90%_90%,rgba(6,78,59,0.16),transparent_45%)]" />
        <div className="absolute inset-0 bg-gradient-to-b from-[#020617]/40 via-[#020617]/70 to-[#020617]" />
      </div>

      <div className="mx-auto max-w-5xl px-6 py-10">
        <div className="flex items-center justify-between">
          <Link href="/" className="flex items-center gap-3">
            <Logo className="scale-110" />
          </Link>
          <div className="text-sm text-white/60">
            <Link href="/login" className="hover:text-white/85">
              Connexion
            </Link>
          </div>
        </div>

        <div className="mt-10 grid gap-8 lg:grid-cols-2">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.5 }}
          >
            <h1 className="text-4xl font-semibold tracking-tight text-white">Contact</h1>
            <p className="mt-3 text-white/70">
              Une question, une démo, ou un besoin spécifique ? Écrivez-nous.
            </p>

            <div className="mt-8 space-y-3">
              <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Mail className="h-4 w-4 text-emerald-300" /> Réponse rapide
                </div>
                <div className="mt-1 text-sm text-white/65">
                  On répond en général sous 24h ouvrées.
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <MessageSquareText className="h-4 w-4 text-emerald-300" /> Usage terrain
                </div>
                <div className="mt-1 text-sm text-white/65">
                  On peut aussi vous aider à paramétrer les pôles, catégories et parcours.
                </div>
              </div>
              <div className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Phone className="h-4 w-4 text-emerald-300" /> Démo
                </div>
                <div className="mt-1 text-sm text-white/65">
                  Laissez un numéro si vous voulez qu’on vous appelle.
                </div>
              </div>
            </div>
          </motion.div>

          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.55, delay: 0.05 }}
          >
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-7 shadow-2xl backdrop-blur-xl sm:p-8">
              <form onSubmit={onSubmit} className="space-y-5">
                {/* honeypot */}
                <input
                  value={form.website ?? ""}
                  onChange={(e) => setForm((f) => ({ ...f, website: e.target.value }))}
                  className="hidden"
                  tabIndex={-1}
                  autoComplete="off"
                />

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-white/85" htmlFor="name">
                      Nom
                    </Label>
                    <div className="relative">
                      <User2 className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                      <Input
                        id="name"
                        value={form.name}
                        onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                        placeholder="Votre nom"
                        className="pl-10 border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                        required
                      />
                    </div>
                  </div>
                  <div className="space-y-2">
                    <Label className="text-white/85" htmlFor="email">
                      Email
                    </Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                      <Input
                        id="email"
                        type="email"
                        value={form.email}
                        onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="votre@email.com"
                        className="pl-10 border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                        required
                      />
                    </div>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-2">
                    <Label className="text-white/85" htmlFor="company">
                      Golf / Société (optionnel)
                    </Label>
                    <Input
                      id="company"
                      value={form.company ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, company: e.target.value }))}
                      placeholder="Golf de …"
                      className="border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                    />
                  </div>
                  <div className="space-y-2">
                    <Label className="text-white/85" htmlFor="phone">
                      Téléphone (optionnel)
                    </Label>
                    <Input
                      id="phone"
                      value={form.phone ?? ""}
                      onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
                      placeholder="+33…"
                      className="border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label className="text-white/85" htmlFor="subject">
                    Sujet
                  </Label>
                  <Input
                    id="subject"
                    value={form.subject}
                    onChange={(e) => setForm((f) => ({ ...f, subject: e.target.value }))}
                    placeholder="Demande de démo / question / support…"
                    className="border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <Label className="text-white/85" htmlFor="message">
                    Message
                  </Label>
                  <Textarea
                    id="message"
                    value={form.message}
                    onChange={(e) => setForm((f) => ({ ...f, message: e.target.value }))}
                    placeholder="Décrivez votre besoin en quelques lignes…"
                    className="border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                    required
                  />
                  <p className="text-xs text-white/45">Minimum 10 caractères.</p>
                </div>

                <Button
                  type="submit"
                  disabled={!canSubmit}
                  className="h-11 w-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500 disabled:opacity-60"
                >
                  {loading ? (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Envoi…
                    </>
                  ) : (
                    <>
                      <Send className="mr-2 h-4 w-4" />
                      Envoyer
                    </>
                  )}
                </Button>

                <div className="text-center text-xs text-white/45">
                  En envoyant, vous acceptez nos{" "}
                  <Link href="/legal/confidentialite" className="text-white/60 hover:text-white/80">
                    règles de confidentialité
                  </Link>
                  .
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}

