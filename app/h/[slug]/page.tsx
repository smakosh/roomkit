import type { Metadata } from "next"
import { notFound } from "next/navigation"

import { HomeViewer } from "@/components/home-viewer"
import { Page } from "@/components/site-header"
import { countryOf } from "@/lib/countries"
import { roomLabel } from "@/lib/options"
import { getHomeBySlug } from "@/lib/server/homes"
import { headerUser, withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"
import { metadataBase } from "@/lib/site"

type Props = { params: Promise<{ slug: string }> }

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  const session = await getSession()
  const found = await getHomeBySlug(slug, session?.user.id)
  if (!found) return { title: "Home not found, Roomkit" }
  const { home } = found
  const rooms = home.data.rooms.map((r) =>
    roomLabel(r.answers.room).toLowerCase()
  )
  const count = home.data.rooms.length
  const description = `${count} ${count === 1 ? "room" : "rooms"} (${[...new Set(rooms)].slice(0, 5).join(", ")}) of real IKEA furniture for ${countryOf(home.country).label}. Walk through it in 3D.`
  const title = `${home.title}, Roomkit`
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
    <Page user={headerUser(session)}>
      <HomeViewer home={withProducts(found.home)} owner={found.owner} />
    </Page>
  )
}
