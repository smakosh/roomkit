import "server-only"

import { and, desc, eq, sql } from "drizzle-orm"

import { db } from "@/lib/db"
import { home } from "@/lib/db/schema"
import type { Home, HomeData } from "@/lib/types"

const toHome = (row: typeof home.$inferSelect): Home => {
  const { preview, ...data } = row.data
  return {
    id: row.id,
    title: row.title,
    country: row.country,
    data,
    public: row.public,
    slug: row.slug,
    pictured: Boolean(preview),
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  }
}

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

const own = (userId: string, id: string) =>
  and(eq(home.userId, userId), eq(home.id, id))

export async function getOwnHome(userId: string, id: string) {
  const [row] = await db.select().from(home).where(own(userId, id))
  return row ? toHome(row) : null
}

async function visible(slug: string, viewerId?: string | null) {
  const [row] = await db.select().from(home).where(eq(home.slug, slug))
  return row && (row.public || row.userId === viewerId) ? row : null
}

export async function getHomeBySlug(slug: string, viewerId?: string | null) {
  const row = await visible(slug, viewerId)
  return row && { home: toHome(row), owner: row.userId === viewerId }
}

export async function getPreview(slug: string, viewerId?: string | null) {
  return (await visible(slug, viewerId))?.data.preview ?? null
}

export async function setPreview(userId: string, id: string, image: string) {
  await db
    .update(home)
    .set({ data: sql`json_set(${home.data}, '$.preview', ${image})` })
    .where(own(userId, id))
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

interface HomeInput {
  id: string
  title: string
  country: string
  data: HomeData
}

async function rewrite(
  userId: string,
  { id, title, country, data }: HomeInput
) {
  const [saved] = await db.select().from(home).where(own(userId, id))
  if (!saved) return null
  const { preview } = saved.data
  const [row] = await db
    .update(home)
    .set({
      title,
      country,
      data: { ...data, ...(preview ? { preview } : {}) },
      updatedAt: new Date(),
    })
    .where(own(userId, id))
    .returning()
  return row
}

async function insert(userId: string, { id, title, country, data }: HomeInput) {
  const slug = `${slugify(title)}-${token()}`
  const [row] = await db
    .insert(home)
    .values({ id, userId, slug, title, country, data })
    .onConflictDoNothing({ target: home.id })
    .returning()
  return row
}

// Two first saves can arrive together, when you leave the studio while one is on its way.
export async function upsertHome(userId: string, input: HomeInput) {
  const row =
    (await rewrite(userId, input)) ??
    (await insert(userId, input)) ??
    (await rewrite(userId, input))
  if (!row) throw new Error("This home belongs to somebody else")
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
    .where(own(userId, id))
    .returning()
  return row ? toHome(row) : null
}

export async function deleteHome(userId: string, id: string) {
  await db.delete(home).where(own(userId, id))
}
