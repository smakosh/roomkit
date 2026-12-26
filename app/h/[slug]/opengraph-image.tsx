import { PREVIEW } from "@/lib/preview"
import { getHomeBySlug, getPreview } from "@/lib/server/homes"
import { getSession } from "@/lib/server/session"

export const alt = "Roomkit home"
export const size = PREVIEW
export const contentType = "image/jpeg"

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const viewer = (await getSession())?.user.id
  const saved = await getPreview(slug, viewer)
  if (saved)
    return new Response(Buffer.from(saved.split(",")[1], "base64"), {
      headers: {
        "content-type": contentType,
        "cache-control": "public, max-age=300",
      },
    })
  const { previewCard } = await import("@/lib/server/preview")
  return previewCard((await getHomeBySlug(slug, viewer))?.home ?? null)
}
