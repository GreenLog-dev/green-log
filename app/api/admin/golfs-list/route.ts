import { NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { getApiUserContext } from "@/lib/api-auth"

export async function GET() {
  const ctxResult = await getApiUserContext()
  if ("error" in ctxResult) return ctxResult.error

  const { user } = ctxResult
  if (user.role !== "super-admin") {
    return NextResponse.json({ error: "Accès refusé" }, { status: 403 })
  }

  const admin = createAdminClient()
  const { data, error } = await admin
    .from("golfs")
    .select("id, name, slug")
    .order("name", { ascending: true })

  if (error) return NextResponse.json({ error: error.message }, { status: 500 })
  return NextResponse.json(data ?? [])
}
