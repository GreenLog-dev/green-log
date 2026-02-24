import type { Metadata } from "next"
import { Suspense } from "react"
import "./globals.css"
import { Toaster } from "@/components/ui/toaster"
import { UserContextProvider } from "@/lib/user-context"

export const metadata: Metadata = {
  title: "GreenLog - Gestion des incidents",
  description: "La maintenance terrain, synchronisée par l'intelligence. Connectez vos équipes mobiles à votre centre de contrôle via WhatsApp.",
  icons: {
    icon: "/logo.png",
    apple: "/logo.png",
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fr">
      <body className="bg-[#F9FAFB] text-[#0F172A] antialiased">
        <Suspense fallback={null}>
          <UserContextProvider>
            {children}
            <Toaster />
          </UserContextProvider>
        </Suspense>
      </body>
    </html>
  )
}
