/**
 * Logger centralisé : évite les fuites de données sensibles en production.
 * En dev : logs complets. En prod : messages uniquement, pas de stack/tokens/téléphones.
 */
const isDev = process.env.NODE_ENV === "development"

function sanitize(value: unknown): string {
  if (value == null) return ""
  if (typeof value === "string") {
    // Masquer tokens, téléphones, IDs sensibles
    if (value.length > 50) return "[truncated]"
    return value.replace(/\+?\d{10,}/g, "[phone]").replace(/[a-f0-9-]{36}/gi, "[id]")
  }
  if (value instanceof Error) return value.message
  if (typeof value === "object") return "[object]"
  return String(value)
}

export const logger = {
  error: (context: string, err?: unknown) => {
    if (isDev) {
      console.error(`[${context}]`, err)
    } else {
      console.error(`[${context}]`, sanitize(err))
    }
  },
  warn: (context: string, msg?: string) => {
    if (isDev && msg) {
      console.warn(`[${context}]`, msg)
    } else {
      console.warn(`[${context}]`)
    }
  },
  info: (context: string, msg?: string) => {
    if (isDev && msg) {
      console.info(`[${context}]`, msg)
    }
  },
}
