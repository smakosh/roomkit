import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"

import { SiteHeader } from "@/components/site-header"
import { Button } from "@/components/ui/button"
import { formatDate, postBySlug, postsOf } from "@/content"
import { headerUser } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return postsOf("blog").map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = postBySlug((await params).slug)
  if (!post) return { title: "Not found — Roomkit" }
  return {
    title: `${post.title} — Roomkit`,
    description: post.summary,
    openGraph: {
      title: post.title,
      description: post.summary,
      type: "article",
    },
  }
}

export default async function PostPage({ params }: Props) {
  const post = postBySlug((await params).slug)
  if (!post || post.kind !== "blog") notFound()
  const session = await getSession()
  return (
    <div className="paper min-h-svh">
      <SiteHeader user={headerUser(session)} />
      <main className="mx-auto flex max-w-3xl flex-col gap-8 px-4 py-12 sm:px-8">
        <Button asChild variant="ghost" size="sm" className="self-start">
          <Link href="/blog">
            <ArrowLeftIcon data-icon="inline-start" />
            Blog
          </Link>
        </Button>
        <header className="flex flex-col gap-3">
          <time className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
            {formatDate(post.date)} · {post.minutes} min read
          </time>
          <h1 className="font-heading text-5xl leading-[0.95] text-balance sm:text-6xl">
            {post.title}
          </h1>
          <p className="text-lg text-pretty text-muted-foreground">
            {post.summary}
          </p>
        </header>
        <article
          className="prose-roomkit"
          dangerouslySetInnerHTML={{ __html: post.html }}
        />
      </main>
    </div>
  )
}
