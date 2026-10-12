import { GUIDES, guideTitle } from "@/lib/furniture"
import type { Category } from "@/lib/types"

export function GET(req: Request) {
  const origin = new URL(req.url).origin
  const lines = (Object.keys(GUIDES) as Category[]).map(
    (c) => `- ${guideTitle(c)}: ${origin}/guides/${c}.md`
  )
  return new Response(`# Furniture guides\n\n${lines.join("\n")}\n`, {
    headers: { "content-type": "text/plain; charset=utf-8" },
  })
}
