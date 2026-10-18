import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { HomeViewer } from "@/components/home-viewer"
import { SiteHeader } from "@/components/site-header"
import { SpriteSheet } from "@/components/sprite-sheet"
import { countryOf } from "@/lib/countries"
import { metadataBase } from "@/lib/site"
import { roomLabel } from "@/lib/options"
import { getHomeBySlug } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const session = await getSession()
  const found = await getHomeBySlug(slug, session?.user.id)
  if (!found) return { title: "Home not found — Roomkit" }
  const { home } = found
  const rooms = home.data.rooms.map((r) =>
    roomLabel(r.answers.room).toLowerCase()
  )
  const description = `${home.data.rooms.length} rooms (${[...new Set(rooms)].slice(0, 5).join(", ")}) composed from real IKEA pieces for ${countryOf(home.country).label}. Drawn to scale in isometric sprites.`
  const title = `${home.title} — Roomkit`
  return {
    title,
    description,
    metadataBase,
    alternates: { canonical: `/h/${slug}` },
    openGraph: { title, description, type: "article", url: `/h/${slug}` },
    twitter: { card: "summary_large_image", title, description },
  }
}

export default async function SharedHomePage({ params }: Props) {
  const { slug } = await params
  const session = await getSession()
  const found = await getHomeBySlug(slug, session?.user.id)
  if (!found) notFound()
  return (
    <div className="paper min-h-svh">
      <SiteHeader user={headerUser(session)} />
      <main className="mx-auto max-w-[92rem] px-4 py-10 sm:px-8">
        <SpriteSheet>
          <HomeViewer home={withProducts(found.home)} owner={found.owner} />
        </SpriteSheet>
      </main>
    </div>
  )
}
