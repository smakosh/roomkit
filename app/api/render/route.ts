import { renderRequestSchema } from "@/lib/schemas"
import { hasAccess, unauthorized } from "@/lib/server/access"
import { assertKey } from "@/lib/server/gateway"
import { renderRoomImage } from "@/lib/server/render"

export const maxDuration = 180

export async function POST(req: Request) {
  if (!(await hasAccess())) return unauthorized()
  const parsed = renderRequestSchema.safeParse(
    await req.json().catch(() => null)
  )
  if (!parsed.success)
    return Response.json(
      { error: "Invalid request", issues: parsed.error.issues },
      { status: 400 }
    )
  try {
    assertKey()
    return Response.json(await renderRoomImage(parsed.data))
  } catch (error) {
    console.error("[render]", error)
    return Response.json(
      {
        error:
          error instanceof Error ? error.message : "Image generation failed",
      },
      { status: 502 }
    )
  }
}
