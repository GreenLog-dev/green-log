import { NextRequest, NextResponse } from "next/server"
import { createAdminClient } from "@/lib/supabase/admin"
import { createClient } from "@/lib/supabase/server"

export async function POST(request: NextRequest) {
  try {
    const supabase = await createClient()
    const formData = await request.formData()
    const file = formData.get("logo") as File | null
    const clubId = formData.get("club_id") as string | null

    if (!clubId) {
      return NextResponse.json({ error: "club_id requis" }, { status: 400 })
    }
    if (!file || file.size === 0) {
      return NextResponse.json({ error: "Aucun fichier fourni" }, { status: 400 })
    }

    const adminClient = createAdminClient()

    // Ensure bucket exists
    const { data: buckets } = await adminClient.storage.listBuckets()
    const bucketExists = buckets?.some((bucket) => bucket.name === "incident-photos")
    if (!bucketExists) {
      await adminClient.storage.createBucket("incident-photos", {
        public: true,
        fileSizeLimit: 5242880,
        allowedMimeTypes: ["image/jpeg", "image/png", "image/webp"],
      })
    }

    const arrayBuffer = await file.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)
    const ext = file.name.split(".").pop() || "png"
    const fileName = `branding/${clubId}/logo-${Date.now()}.${ext}`

    const { data: uploadData, error: uploadError } = await adminClient.storage
      .from("incident-photos")
      .upload(fileName, buffer, {
        contentType: file.type || "image/png",
        upsert: true,
        cacheControl: "3600",
      })

    if (uploadError || !uploadData) {
      return NextResponse.json({ error: "Erreur upload" }, { status: 500 })
    }

    const {
      data: { publicUrl },
    } = adminClient.storage.from("incident-photos").getPublicUrl(fileName)

    const { error: updateError } = await createAdminClient()
      .from("clubs")
      .update({ logo: publicUrl })
      .eq("id", clubId)

    if (updateError) {
      return NextResponse.json({ error: updateError.message }, { status: 500 })
    }

    return NextResponse.json({ logo_url: publicUrl })
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Erreur interne" },
      { status: 500 }
    )
  }
}
