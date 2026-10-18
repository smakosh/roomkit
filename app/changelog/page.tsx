import type { Metadata } from "next"

import { SiteHeader } from "@/components/site-header"
import { formatDate, postsOf } from "@/content"
import { headerUser } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = {
  title: "Changelog — Roomkit",
  description: "What changed in Roomkit, release by release.",
}

export default async function ChangelogPage() {
  const session = await getSession()
  const posts = postsOf("changelog")
  return (
    <div className="paper min-h-svh">
      <SiteHeader user={headerUser(session)} />
      <main className="mx-auto flex max-w-3xl flex-col gap-12 px-4 py-12 sm:px-8">
        <div className="flex flex-col gap-2">
          <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            {posts.length} releases
          </p>
          <h1 className="font-heading text-5xl leading-none sm:text-6xl">
            Changelog
          </h1>
          <p className="text-muted-foreground">
            What changed, when, and why it matters.
          </p>
        </div>
        <ol className="relative flex flex-col gap-14 border-l border-border/70 pl-8">
          {posts.map((p) => (
            <li key={p.slug} id={p.slug} className="relative">
              <span className="absolute top-1.5 -left-[2.3rem] size-3 rounded-full bg-foreground ring-4 ring-background" />
              <time className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
                {formatDate(p.date)}
              </time>
              <h2 className="mt-1 font-heading text-3xl leading-tight">
                {p.title}
              </h2>
              <div
                className="prose-roomkit mt-4 text-sm"
                dangerouslySetInnerHTML={{ __html: p.html }}
              />
            </li>
          ))}
        </ol>
      </main>
    </div>
  )
}
