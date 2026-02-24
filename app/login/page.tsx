"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { useRouter } from "next/navigation"
import Link from "next/link"
import Image from "next/image"
import { Button } from "@/components/ui/button"
import { Input } from "@/components/ui/input"
import { Label } from "@/components/ui/label"
import { createClient } from "@/lib/supabase/client"
import { useToast } from "@/components/ui/use-toast"
import { Eye, EyeOff, Lock, Mail, LogIn, Loader2 } from "lucide-react"
import { Logo } from "@/components/Logo"

export default function LoginPage() {
  const [email, setEmail] = useState("")
  const [password, setPassword] = useState("")
  const [loading, setLoading] = useState(false)
  const [showPassword, setShowPassword] = useState(false)
  const router = useRouter()
  const { toast } = useToast()

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)

    try {
      const supabase = createClient()
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      })

      if (error) throw error

      if (data.user) {
        const { data: profile } = await supabase
          .from("profiles")
          .select("role")
          .eq("id", data.user.id)
          .single()

        const role = profile?.role ?? "manager"

        toast({
          title: "Connexion réussie",
          description: "Redirection...",
        })

        // Navigation "hard" pour éviter un flash 401 /api/me juste après login (cookie propagation)
        await supabase.auth.getSession().catch(() => {})
        const target = role === "super-admin" ? "/admin" : "/"
        window.location.assign(target)
      }
    } catch (error: unknown) {
      toast({
        title: "Erreur de connexion",
        description: error instanceof Error ? error.message : "Email ou mot de passe incorrect",
        variant: "destructive",
      })
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative min-h-screen bg-[#020617]">
      {/* Background */}
      <div className="pointer-events-none fixed inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(circle_at_20%_10%,rgba(16,185,129,0.14),transparent_45%),radial-gradient(circle_at_90%_90%,rgba(6,78,59,0.16),transparent_45%)]" />
        <div className="absolute inset-0 opacity-[0.22] mix-blend-soft-light">
          <Image
            src="/hero_background.jpg"
            alt=""
            fill
            priority
            className="object-cover"
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-b from-[#020617]/40 via-[#020617]/70 to-[#020617]" />
      </div>

      <div className="mx-auto grid min-h-screen max-w-6xl grid-cols-1 items-center gap-10 px-6 py-10 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:px-10">
        {/* Left / Product */}
        <div className="hidden flex-col justify-center py-4 lg:flex">
          <div>
            <div className="flex items-center gap-3">
              <Logo className="scale-110" />
            </div>

            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.6, delay: 0.05 }}
              className="mt-8"
            >
              <h1 className="text-4xl font-semibold tracking-tight text-white">
                La maintenance terrain,
                <span className="text-emerald-300"> enfin lisible</span>.
              </h1>
              <p className="mt-3 max-w-lg text-base leading-relaxed text-white/70">
                Centralisez vos signalements (WhatsApp + équipe), priorisez, assignez et exportez des rapports propres.
              </p>
            </motion.div>

            <div className="mt-7 grid max-w-lg gap-3">
              {[
                { title: "Clarté", desc: "Actifs / résolus / archivés séparés, sans mélange." },
                { title: "Temps réel", desc: "Le terrain bouge, l’interface suit (live updates)." },
                { title: "Rapports", desc: "PDF/Excel propres, prêts à envoyer." },
              ].map((x) => (
                <div key={x.title} className="rounded-xl border border-white/10 bg-white/[0.04] px-4 py-3">
                  <div className="text-sm font-semibold text-white">{x.title}</div>
                  <div className="text-sm text-white/65">{x.desc}</div>
                </div>
              ))}
            </div>
          </div>

        </div>

        {/* Right / Login Card */}
        <div className="flex items-center justify-center">
          <motion.div
            initial={{ opacity: 0, y: 18 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
            className="w-full max-w-md"
          >
            <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-7 shadow-2xl backdrop-blur-xl sm:p-8">
              {/* Header: logo + contact (mobile: empilé, aligné à gauche) */}
              <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex items-center gap-3 lg:hidden">
                  <Logo />
                </div>
                <div className="text-xs font-medium text-white/55">
                  Besoin d’aide ?{" "}
                  <Link href="/contact" className="text-emerald-300 hover:text-emerald-200">
                    Contact
                  </Link>
                </div>
              </div>

              <div className="mt-7">
                <h2 className="text-2xl font-semibold tracking-tight text-white">Connexion</h2>
                <p className="mt-1 text-sm text-white/65">
                  Accédez à votre espace de gestion.
                </p>
              </div>

              <form onSubmit={handleLogin} className="mt-7 space-y-5">
                <div className="space-y-2">
                  <Label htmlFor="email" className="text-white/85">
                    Email
                  </Label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                    <Input
                      id="email"
                      type="email"
                      placeholder="votre@email.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      required
                      autoComplete="email"
                      className="pl-10 border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="password" className="text-white/85">
                    Mot de passe
                  </Label>
                  <div className="relative">
                    <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-white/45" />
                    <Input
                      id="password"
                      type={showPassword ? "text" : "password"}
                      placeholder="••••••••"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      required
                      autoComplete="current-password"
                      className="pl-10 pr-11 border-white/10 bg-white/[0.03] text-white placeholder:text-white/35 focus:border-emerald-400/60 focus:ring-emerald-400/20"
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      className="absolute right-2 top-1/2 -translate-y-1/2 rounded-md p-2 text-white/55 hover:bg-white/5 hover:text-white"
                      aria-label={showPassword ? "Masquer le mot de passe" : "Afficher le mot de passe"}
                    >
                      {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <Button
                  type="submit"
                  disabled={loading}
                  className="h-11 w-full bg-emerald-600 text-white shadow-lg shadow-emerald-600/20 hover:bg-emerald-500"
                >
                  {loading ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Connexion…
                    </>
                  ) : (
                    <>
                      <LogIn className="mr-2 h-4 w-4" />
                      Se connecter
                    </>
                  )}
                </Button>

                <div className="text-center text-sm text-white/55">
                  <Link href="/legal/cgu" className="hover:text-white/80">
                    CGU
                  </Link>
                  {" · "}
                  <Link href="/legal/confidentialite" className="hover:text-white/80">
                    Confidentialité
                  </Link>
                </div>
              </form>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  )
}
