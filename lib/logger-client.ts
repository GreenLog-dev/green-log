/**
 * Logger client : pour composants "use client".
 * En production, les erreurs ne sont pas affichées dans la console du navigateur
 * pour éviter toute fuite d'informations sensibles.
 */
const isDev = typeof window !== "undefined" && process.env.NODE_ENV === "development"

export const clientLogger = {
  error: (context: string, err?: unknown) => {
    if (isDev) {
      console.error(`[${context}]`, err)
    }
  },
  warn: (context: string, msg?: string) => {
    if (isDev && msg) {
      console.warn(`[${context}]`, msg)
    }
  },
}
