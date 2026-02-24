import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"

/**
 * Open-Meteo API (gratuit, sans clé)
 * https://api.open-meteo.com/v1/forecast
 */
export async function GET(request: Request) {
  const ctxResult = await getApiUserContext()
  if ("error" in ctxResult) return ctxResult.error

  const { searchParams } = new URL(request.url)
  const clubId = searchParams.get("club_id")
  if (!clubId) {
    return NextResponse.json({ temperature: null, wind: null })
  }

  const admin = createAdminClient()
  const { data: club } = await admin
    .from("clubs")
    .select("latitude, longitude, golf_id")
    .eq("id", clubId)
    .single()

  if (!club?.latitude || !club?.longitude) {
    return NextResponse.json({ temperature: null, wind: null })
  }

  // Vérifier que l'utilisateur a accès à ce club
  const { user } = ctxResult
  if (user.role === "manager" && user.golfId !== club.golf_id) {
    return NextResponse.json({ temperature: null, wind: null })
  }

  try {
    const url = `https://api.open-meteo.com/v1/forecast?latitude=${club.latitude}&longitude=${club.longitude}&current=temperature_2m,wind_speed_10m`
    const res = await fetch(url, { next: { revalidate: 600 } })
    if (!res.ok) throw new Error("API météo indisponible")
    const data = await res.json()
    const current = data?.current
    return NextResponse.json({
      temperature: current?.temperature_2m ?? null,
      wind: current?.wind_speed_10m ?? null,
    })
  } catch {
    return NextResponse.json({ temperature: null, wind: null })
  }
}
