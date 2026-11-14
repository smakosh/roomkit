import "server-only"

import { and, desc, eq } from "drizzle-orm"

import { db } from "@/lib/db"
import { home } from "@/lib/db/schema"
import type { Home, HomeData } from "@/lib/types"

const toHome = (row: typeof home.$inferSelect): Home => ({
  id: row.id,
  title: row.title,
  country: row.country,
  data: row.data,
  public: row.public,
  slug: row.slug,
  createdAt: row.createdAt.toISOString(),
  updatedAt: row.updatedAt.toISOString(),
})

const slugify = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40) || "home"

const token = () => Math.random().toString(36).slice(2, 8)

export async function listHomes(userId: string) {
  const rows = await db
    .select()
    .from(home)
    .where(eq(home.userId, userId))
    .orderBy(desc(home.updatedAt))
  return rows.map(toHome)
}

export async function getOwnHome(userId: string, id: string) {
  const [row] = await db
    .select()
    .from(home)
    .where(and(eq(home.userId, userId), eq(home.id, id)))
  return row ? toHome(row) : null
}

export async function getHomeBySlug(slug: string, viewerId?: string | null) {
  const [row] = await db.select().from(home).where(eq(home.slug, slug))
  if (!row) return null
  if (!row.public && row.userId !== viewerId) return null
  return { home: toHome(row), owner: row.userId === viewerId }
}

export async function listPublicHomes(limit = 12) {
  try {
    const rows = await db
      .select()
      .from(home)
      .where(eq(home.public, true))
      .orderBy(desc(home.updatedAt))
      .limit(limit)
    return rows.map(toHome)
  } catch (error) {
    console.error("[homes] public homes unavailable", error)
    return []
  }
}

export async function upsertHome(
  userId: string,
  input: { id: string; title: string; country: string; data: HomeData }
) {
  const existing = await getOwnHome(userId, input.id)
  if (existing) {
    const [row] = await db
      .update(home)
      .set({
        title: input.title,
        country: input.country,
        data: input.data,
        updatedAt: new Date(),
      })
      .where(and(eq(home.userId, userId), eq(home.id, input.id)))
      .returning()
    return toHome(row)
  }
  const [row] = await db
    .insert(home)
    .values({
      id: input.id,
      userId,
      slug: `${slugify(input.title)}-${token()}`,
      title: input.title,
      country: input.country,
      data: input.data,
    })
    .returning()
  return toHome(row)
}

export async function setHomePublic(
  userId: string,
  id: string,
  value: boolean
) {
  const [row] = await db
    .update(home)
    .set({ public: value, updatedAt: new Date() })
    .where(and(eq(home.userId, userId), eq(home.id, id)))
    .returning()
  return row ? toHome(row) : null
}

export async function deleteHome(userId: string, id: string) {
  await db.delete(home).where(and(eq(home.userId, userId), eq(home.id, id)))
}
