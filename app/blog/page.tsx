import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { SiteHeader } from "@/components/site-header"
import { Card } from "@/components/ui/card"
import { formatDate, postsOf } from "@/content"
import { headerUser } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = {
  title: "Blog — Roomkit",
  description:
    "Notes on furnishing homes, sprites and the engines behind Roomkit.",
}

export default async function BlogPage() {
  const session = await getSession()
  const posts = postsOf("blog")
  return (
    <div className="paper min-h-svh">
      <SiteHeader user={headerUser(session)} />
      <main className="mx-auto flex max-w-4xl flex-col gap-10 px-4 py-12 sm:px-8">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            Blog
          </p>
          <h1 className="font-heading text-5xl leading-none sm:text-6xl">
            Notes from the studio
          </h1>
          <p className="text-muted-foreground">
            How the sprites get made, and how to plan a home that hangs
            together.
          </p>
        </div>
        <div className="flex flex-col gap-4">
          {posts.map((p) => (
            <Link key={p.slug} href={`/blog/${p.slug}`} className="group">
              <Card className="gap-2 p-6 transition-shadow group-hover:shadow-lg">
                <time className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
                  {formatDate(p.date)} · {p.minutes} min read
                </time>
                <h2 className="font-heading text-3xl leading-tight text-balance">
                  {p.title}
                </h2>
                <p className="text-pretty text-muted-foreground">{p.summary}</p>
                <span className="mt-2 flex items-center gap-1 text-sm underline-offset-4 group-hover:underline">
                  Read
                  <ArrowRightIcon className="size-4" />
                </span>
              </Card>
            </Link>
          ))}
        </div>
      </main>
    </div>
  )
}
