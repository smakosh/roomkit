import matter from "gray-matter"
import { marked } from "marked"

import openSource from "./posts/2026-12-27-open-source.md"
import walkThrough from "./posts/2026-12-26-walk-through-it.md"
import voiceStudio from "./posts/2026-11-14-voice-studio.md"
import wholeHomes from "./posts/2026-10-18-whole-homes.md"
import embeddings from "./posts/2026-10-16-embeddings-on-workers.md"
import catalog from "./posts/2026-10-14-ikea-catalog.md"
import guides from "./posts/2026-10-12-guides-and-decisions.md"
import launch from "./posts/2026-10-10-launch.md"
import drawing from "./posts/how-roomkit-draws-3000-ikea-products.md"
import roomByRoom from "./posts/furnish-an-apartment-room-by-room.md"

export type PostKind = "changelog" | "blog"

export interface Post {
  slug: string
  title: string
  date: string
  kind: PostKind
  summary: string
  html: string
  minutes: number
}

const RAW: [string, string][] = [
  ["open-source", openSource],
  ["walk-through-it", walkThrough],
  ["voice-studio", voiceStudio],
  ["whole-homes-rotation-countries-accounts", wholeHomes],
  ["embeddings-on-cloudflare-workers", embeddings],
  ["ikea-catalog-12-rooms-drag", catalog],
  ["guides-decisions-benchmark", guides],
  ["roomkit-launch", launch],
  ["how-roomkit-draws-3000-ikea-products", drawing],
  ["furnish-an-apartment-room-by-room", roomByRoom],
]

marked.setOptions({ gfm: true })

export const POSTS: Post[] = RAW.map(([slug, raw]) => {
  const { data, content } = matter(raw)
  const date =
    data.date instanceof Date
      ? data.date.toISOString().slice(0, 10)
      : String(data.date)
  return {
    slug,
    title: String(data.title),
    date,
    kind: data.kind as PostKind,
    summary: String(data.summary ?? ""),
    html: marked.parse(content) as string,
    minutes: Math.max(1, Math.round(content.split(/\s+/).length / 220)),
  }
}).sort((a, b) => b.date.localeCompare(a.date))

export const postsOf = (kind: PostKind) => POSTS.filter((p) => p.kind === kind)
export const postBySlug = (slug: string) => POSTS.find((p) => p.slug === slug)

export const formatDate = (iso: string) =>
  new Date(iso + "T00:00:00Z").toLocaleDateString("en-US", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "UTC",
  })
