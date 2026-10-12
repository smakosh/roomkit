import { GUIDES } from "@/lib/furniture"
import type { Category } from "@/lib/types"

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ file: string }> }
) {
  const category = (await params).file.replace(/\.md$/, "")
  if (!Object.hasOwn(GUIDES, category))
    return new Response("Guide not found", { status: 404 })
  return new Response(GUIDES[category as Category], {
    headers: { "content-type": "text/plain; charset=utf-8" },
  })
}
