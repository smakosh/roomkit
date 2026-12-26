import type { Metadata } from "next"

import { Page } from "@/components/site-header"
import { formatDate, postsOf } from "@/content"
import { headerUser } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const metadata: Metadata = {
  title: "What's new, Roomkit",
  description: "What changed in Roomkit, release by release.",
}

export default async function ChangelogPage() {
  const session = await getSession()
  return (
    <Page user={headerUser(session)} className="shell py-10 sm:py-14">
      <h1 className="text-[clamp(2.4rem,6vw,5rem)] tracking-[-0.05em]">
        What’s new
      </h1>
      <ol className="mt-10">
        {postsOf("changelog").map((p) => (
          <li
            key={p.slug}
            id={p.slug}
            className="grid scroll-mt-24 gap-4 border-t-[1.5px] border-foreground py-10 md:grid-cols-[12rem_1fr]"
          >
            <time className="num text-sm text-muted-foreground">
              {formatDate(p.date)}
            </time>
            <div>
              <h2 className="max-w-3xl text-3xl sm:text-4xl">{p.title}</h2>
              <div
                className="prose-kit mt-5"
                dangerouslySetInnerHTML={{ __html: p.html }}
              />
            </div>
          </li>
        ))}
      </ol>
    </Page>
  )
}
