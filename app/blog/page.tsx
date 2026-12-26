import type { Metadata } from "next"
import Link from "next/link"

import { Page } from "@/components/site-header"
import { formatDate, postsOf } from "@/content"
import { headerUser } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = {
  title: "Journal, Roomkit",
  description:
    "How the furniture gets drawn, and how to plan a home that hangs together.",
}

export default async function BlogPage() {
  const session = await getSession()
  return (
    <Page user={headerUser(session)} className="shell py-10 sm:py-14">
      <h1 className="text-[clamp(2.4rem,6vw,5rem)] tracking-[-0.05em]">
        Journal
      </h1>
      <ul className="mt-10 border-t-[1.5px] border-foreground">
        {postsOf("blog").map((p) => (
          <li key={p.slug} className="border-b-[1.5px] border-foreground">
            <Link
              href={`/blog/${p.slug}`}
              className="group grid gap-3 py-8 md:grid-cols-[12rem_1fr]"
            >
              <time className="num text-sm text-muted-foreground">
                {formatDate(p.date)}
                <br />
                {p.minutes} min read
              </time>
              <span>
                <span className="block max-w-3xl text-3xl leading-tight font-extrabold tracking-[-0.035em] decoration-sun decoration-4 underline-offset-4 group-hover:underline sm:text-4xl">
                  {p.title}
                </span>
                <span className="mt-3 block max-w-2xl text-muted-foreground">
                  {p.summary}
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </Page>
  )
}
