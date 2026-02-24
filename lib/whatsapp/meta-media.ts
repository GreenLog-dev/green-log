import { createAdminClient } from "@/lib/supabase/admin"

const META_GRAPH_API = "https://graph.facebook.com/v21.0"
const BUCKET_NAME = "incident-photos"

/**
 * Télécharge une image depuis l'API Meta WhatsApp (media_id) et l'upload dans Supabase Storage
 * @param mediaId ID du média retourné par le webhook WhatsApp
 * @param prefix Préfixe pour le nom du fichier (ex: incident-id ou "wa")
 * @returns URL publique de l'image dans Supabase Storage
 */
export async function downloadMetaMediaAndUpload(
  mediaId: string,
  prefix: string
): Promise<string> {
  const token = process.env.WHATSAPP_ACCESS_TOKEN || process.env.META_WHATSAPP_ACCESS_TOKEN
  if (!token) {
    throw new Error("WHATSAPP_ACCESS_TOKEN non configuré")
  }

  // 1. Récupérer l'URL du média depuis Meta
  const metaRes = await fetch(`${META_GRAPH_API}/${mediaId}`, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!metaRes.ok) {
    const err = await metaRes.text()
    throw new Error(`Meta media URL fetch failed: ${metaRes.status} ${err}`)
  }

  const metaData = (await metaRes.json()) as { url?: string }
  const mediaUrl = metaData?.url
  if (!mediaUrl) {
    throw new Error("Meta media URL not found in response")
  }

  // 2. Télécharger le fichier (Meta exige le token dans le header)
  const downloadRes = await fetch(mediaUrl, {
    headers: { Authorization: `Bearer ${token}` },
  })
  if (!downloadRes.ok) {
    throw new Error(`Media download failed: ${downloadRes.status}`)
  }

  const imageBlob = await downloadRes.blob()
  const arrayBuffer = await imageBlob.arrayBuffer()
  const buffer = Buffer.from(arrayBuffer)

  // 3. Upload vers Supabase Storage
  const supabase = createAdminClient()

  // S'assurer que le bucket existe
  const { data: buckets } = await supabase.storage.listBuckets()
  const bucketExists = buckets?.some((b) => b.name === BUCKET_NAME)
  if (!bucketExists) {
    await supabase.storage.createBucket(BUCKET_NAME, {
      public: true,
      fileSizeLimit: 5242880,
    })
  }

  const fileExt = "jpg" // Meta WhatsApp envoie généralement en jpeg
  const fileName = `whatsapp/${prefix}-${Date.now()}.${fileExt}`

  const { error } = await supabase.storage
    .from(BUCKET_NAME)
    .upload(fileName, buffer, {
      contentType: imageBlob.type || "image/jpeg",
      upsert: false,
    })

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`)
  }

  const { data } = supabase.storage.from(BUCKET_NAME).getPublicUrl(fileName)
  return data.publicUrl
}
