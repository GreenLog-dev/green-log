"use client"

import { useState } from "react"
import { motion } from "framer-motion"
import { PremiumSidebar } from "@/components/dashboard/premium-sidebar"
import { HeaderWithWeather } from "@/components/dashboard/header-with-weather"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { Users, Settings, Tag, Flag, AlertCircle } from "lucide-react"
import { LocationsManager } from "@/components/admin/locations-manager"
import { StaffManager } from "@/components/admin/staff-manager"
import { CategoriesManager } from "@/components/admin/categories-manager"
import { CoursesManager } from "@/components/admin/courses-manager"
import { PolesManager } from "@/components/admin/poles-manager"
import { useUserContext } from "@/lib/user-context"

export default function ConfigurationPage() {
  const userContext = useUserContext()
  const clubId = userContext?.defaultClubId ?? null
  const [mainTab, setMainTab] = useState("structure")
  const [structureTab, setStructureTab] = useState("poles")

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
        className="flex h-screen overflow-hidden bg-white font-sans"
      >
        <PremiumSidebar />
        <div className="lg:ml-64 flex-1 flex items-center justify-center p-8">
          <div className="text-center max-w-md">
            <AlertCircle className="h-12 w-12 text-amber-500 mx-auto mb-4" />
            <h2 className="text-xl font-semibold text-slate-900 mb-2">Aucun club configuré</h2>
            <p className="text-slate-600">
              Votre golf n&apos;a pas encore de club. Contactez le super-administrateur pour qu&apos;il crée un club pour {userContext.golfName || "votre golf"}.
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
      className="flex h-screen overflow-hidden bg-white font-sans"
    >
      <PremiumSidebar />
      
      <div className="lg:ml-64 flex flex-1 flex-col overflow-hidden">
        <HeaderWithWeather courseName="Configuration du Domaine" clubId={clubId ?? undefined} />
        
        <div className="flex-1 overflow-y-auto bg-[#F8FAFC]">
          <div className="max-w-7xl mx-auto p-8">
            {/* Header */}
            <div className="mb-8">
              <h1 className="text-3xl font-bold text-[#1A3A32] mb-2">
                Configuration du Domaine
              </h1>
              <p className="text-slate-600">
                Gérez la structure (pôles, catégories, lieux), les parcours et l’équipe
              </p>
            </div>

            {/* Tabs Navigation */}
            <Tabs value={mainTab} onValueChange={setMainTab} className="w-full">
              <TabsList className="relative grid w-full grid-cols-3 bg-white border border-[#E5E7EB] rounded-lg p-1 shadow-sm">
                <TabsTrigger
                  value="structure"
                  className="relative overflow-hidden data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=inactive]:text-slate-700"
                >
                  {mainTab === "structure" && (
                    <motion.div
                      layoutId="config-main-tabs-indicator"
                      transition={{ type: "spring", stiffness: 520, damping: 42 }}
                      className="absolute inset-0 rounded-md bg-[#064e3b] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <Settings className="h-4 w-4" />
                    <span>Structure</span>
                  </span>
                </TabsTrigger>

                <TabsTrigger
                  value="equipe"
                  className="relative overflow-hidden data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=inactive]:text-slate-700"
                >
                  {mainTab === "equipe" && (
                    <motion.div
                      layoutId="config-main-tabs-indicator"
                      transition={{ type: "spring", stiffness: 520, damping: 42 }}
                      className="absolute inset-0 rounded-md bg-[#064e3b] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <Users className="h-4 w-4" />
                    <span>Équipe</span>
                  </span>
                </TabsTrigger>

                <TabsTrigger
                  value="parcours"
                  className="relative overflow-hidden data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=inactive]:text-slate-700"
                >
                  {mainTab === "parcours" && (
                    <motion.div
                      layoutId="config-main-tabs-indicator"
                      transition={{ type: "spring", stiffness: 520, damping: 42 }}
                      className="absolute inset-0 rounded-md bg-[#064e3b] shadow-sm"
                    />
                  )}
                  <span className="relative z-10 flex items-center justify-center gap-2">
                    <Flag className="h-4 w-4" />
                    <span>Parcours</span>
                  </span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="structure" className="mt-6 space-y-6">
                <Tabs value={structureTab} onValueChange={setStructureTab} className="w-full">
                  <TabsList className="relative grid w-full grid-cols-3 bg-white border border-[#E5E7EB] rounded-lg p-1 mb-4">
                    <TabsTrigger
                      value="poles"
                      className="relative overflow-hidden data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=inactive]:text-slate-700"
                    >
                      {structureTab === "poles" && (
                        <motion.div
                          layoutId="config-structure-tabs-indicator"
                          transition={{ type: "spring", stiffness: 520, damping: 42 }}
                          className="absolute inset-0 rounded-md bg-[#064e3b] shadow-sm"
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center gap-2">
                        <Flag className="h-4 w-4" />
                        <span>Pôles</span>
                      </span>
                    </TabsTrigger>

                    <TabsTrigger
                      value="categories"
                      className="relative overflow-hidden data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=inactive]:text-slate-700"
                    >
                      {structureTab === "categories" && (
                        <motion.div
                          layoutId="config-structure-tabs-indicator"
                          transition={{ type: "spring", stiffness: 520, damping: 42 }}
                          className="absolute inset-0 rounded-md bg-[#064e3b] shadow-sm"
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center gap-2">
                        <Tag className="h-4 w-4" />
                        <span>Catégories</span>
                      </span>
                    </TabsTrigger>

                    <TabsTrigger
                      value="locations"
                      className="relative overflow-hidden data-[state=active]:bg-transparent data-[state=active]:text-white data-[state=inactive]:text-slate-700"
                    >
                      {structureTab === "locations" && (
                        <motion.div
                          layoutId="config-structure-tabs-indicator"
                          transition={{ type: "spring", stiffness: 520, damping: 42 }}
                          className="absolute inset-0 rounded-md bg-[#064e3b] shadow-sm"
                        />
                      )}
                      <span className="relative z-10 flex items-center justify-center gap-2">
                        <Settings className="h-4 w-4" />
                        <span>Lieux</span>
                      </span>
                    </TabsTrigger>
                  </TabsList>
                  <TabsContent value="poles">
                    <PolesManager clubId={clubId} />
                  </TabsContent>
                  <TabsContent value="categories">
                    <CategoriesManager clubId={clubId} />
                  </TabsContent>
                  <TabsContent value="locations">
                    <LocationsManager clubId={clubId} />
                  </TabsContent>
                </Tabs>
              </TabsContent>

              <TabsContent value="equipe" className="mt-6">
                <StaffManager clubId={clubId} />
              </TabsContent>

              <TabsContent value="parcours" className="mt-6">
                <CoursesManager clubId={clubId} />
              </TabsContent>
            </Tabs>
          </div>
        </div>
      </div>
    </motion.div>
  )
}
