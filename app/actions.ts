"use server"

import { cookies } from "next/headers"
import { redirect } from "next/navigation"
import { z } from "zod"

import { COUNTRY_CODES, COUNTRY_COOKIE } from "@/lib/countries"
import {
  answersSchema,
  designSchema,
  finishSchema,
  layoutSchema,
  sizeSchema,
} from "@/lib/schemas"
import {
  deleteHome as removeHome,
  setHomePublic,
  setPreview,
  upsertHome,
} from "@/lib/server/homes"
import { getSession } from "@/lib/server/session"
import type { Home } from "@/lib/types"

const homeInput = z.object({
  id: z.string().uuid(),
  title: z.string().min(1).max(80),
  country: z.string().refine((c) => COUNTRY_CODES.includes(c)),
  data: z.object({
    floors: z
      .array(z.object({ id: z.string().max(40), name: z.string().max(40) }))
      .max(12),
    rooms: z
      .array(
        z.object({
          id: z.string().max(40),
          floorId: z.string().max(40),
          answers: answersSchema,
          design: designSchema,
          size: sizeSchema.optional(),
          layout: layoutSchema.optional(),
          finish: finishSchema.optional(),
          createdAt: z.string(),
        })
      )
      .max(60),
  }),
})

export type SaveResult = { ok: true; home: Home } | { ok: false; error: string }

export async function saveHome(input: unknown): Promise<SaveResult> {
  const session = await getSession()
  if (!session) return { ok: false, error: "Sign in to save your home" }
  const parsed = homeInput.safeParse(input)
  if (!parsed.success) return { ok: false, error: "Invalid home" }
  const saved = await upsertHome(session.user.id, parsed.data)
  return { ok: true, home: saved }
}

export async function shareHome(
  id: string,
  value: boolean
): Promise<SaveResult> {
  const session = await getSession()
  if (!session) return { ok: false, error: "Sign in first" }
  const saved = await setHomePublic(session.user.id, id, value)
  if (!saved) return { ok: false, error: "Home not found" }
  return { ok: true, home: saved }
}

const preview = z
  .string()
  .max(400_000)
  .regex(/^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/)

export async function savePreview(id: string, image: string) {
  const session = await getSession()
  if (session && preview.safeParse(image).success)
    await setPreview(session.user.id, id, image)
}

export async function deleteHome(id: string) {
  const session = await getSession()
  if (!session) return
  await removeHome(session.user.id, id)
  redirect("/homes")
}

export async function setCountry(code: string) {
  if (!COUNTRY_CODES.includes(code)) return
  ;(await cookies()).set(COUNTRY_COOKIE, code, {
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
    sameSite: "lax",
  })
}
