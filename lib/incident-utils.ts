import { Incident } from "./types"

/**
 * Récupère le nom d'affichage de la location pour un incident
 * Utilise dans l'ordre de priorité :
 * 1. incident.location (legacy)
 * 2. locationsMap[incident.location_id] (depuis la table locations)
 * 3. Trou {hole_number} si hole_number existe
 * 4. "Lieu non spécifié" comme fallback
 */
export function getDisplayLocation(
  incident: Incident,
  locationsMap?: Record<string, string>
): string {
  // 1. Utiliser le champ legacy location si présent
  if (incident.location) {
    return incident.location
  }

  // 2. Utiliser le nom depuis locationsMap si location_id existe
  if (incident.location_id && locationsMap?.[incident.location_id]) {
    return locationsMap[incident.location_id]
  }

  // 3. Utiliser hole_number si présent
  if (incident.hole_number) {
    return `Trou ${incident.hole_number}`
  }

  // 4. Fallback
  return "Lieu non renseigné"
}
