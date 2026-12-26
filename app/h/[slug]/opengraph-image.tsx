import { PREVIEW } from "@/lib/preview"
import { getPreview } from "@/lib/server/homes"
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
  const saved = await getPreview(slug, (await getSession())?.user.id)
  if (!saved)
    return new Response(null, {
      status: 302,
      headers: { location: "/landing/preview.jpg" },
    })
  return new Response(Buffer.from(saved.split(",")[1], "base64"), {
    headers: {
      "content-type": contentType,
      "cache-control": "public, max-age=300",
    },
  })
}
