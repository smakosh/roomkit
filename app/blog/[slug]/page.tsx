import type { Metadata } from "next"
import Link from "next/link"
import { notFound } from "next/navigation"
import { ArrowLeftIcon } from "lucide-react"

import { Page } from "@/components/site-header"
import { formatDate, postBySlug, postsOf } from "@/content"
import { headerUser } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

type Props = { params: Promise<{ slug: string }> }

export function generateStaticParams() {
  return postsOf("blog").map((p) => ({ slug: p.slug }))
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const post = postBySlug((await params).slug)
  if (!post) return { title: "Not found, Roomkit" }
  return {
    title: `${post.title}, Roomkit`,
    description: post.summary,
    openGraph: {
      title: post.title,
      description: post.summary,
      type: "article",
      images: ["/landing/preview.jpg"],
    },
  }
}

export default async function PostPage({ params }: Props) {
  const post = postBySlug((await params).slug)
  if (!post || post.kind !== "blog") notFound()
  const session = await getSession()
  return (
    <Page user={headerUser(session)} className="shell py-10 sm:py-14">
      <Link
        href="/blog"
        className="inline-flex items-center gap-1.5 text-sm font-bold hover:underline"
      >
        <ArrowLeftIcon className="size-4" />
        Journal
      </Link>
      <h1 className="mt-6 max-w-5xl text-[clamp(2.2rem,5.6vw,4.8rem)] tracking-[-0.05em]">
        {post.title}
      </h1>
      <p className="num mt-5 text-sm text-muted-foreground">
        {formatDate(post.date)}, {post.minutes} min read
      </p>
      <article
        className="prose-kit mt-10"
        dangerouslySetInnerHTML={{ __html: post.html }}
      />
    </Page>
  )
}
