import Link from "next/link"

import { Wordmark } from "@/components/brand"
import { HeroRoom } from "@/components/landing/flat"
import stats from "@/lib/ikea-stats.json"
import type { DemoRoom } from "@/lib/server/demo"

export function AuthShell({
  title,
  description,
  room,
  children,
}: {
  title: string
  description: string
  room: DemoRoom
  children: React.ReactNode
}) {
  return (
    <main className="grid min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(0,1.2fr)]">
      <section className="flex flex-col p-6 sm:p-10">
        <Link href="/" aria-label="Roomkit home" className="self-start">
          <Wordmark />
        </Link>
        <div className="rise-in m-auto w-full max-w-sm py-10">
          <h1 className="text-4xl">{title}</h1>
          <p className="mt-3 mb-8 text-muted-foreground">{description}</p>
          {children}
        </div>
      </section>
      <aside className="squared hidden flex-col justify-center border-l-[1.5px] border-foreground bg-bench p-12 lg:flex">
        <HeroRoom room={room} />
        <dl className="mx-auto mt-10 grid w-full max-w-lg grid-cols-3 gap-6">
          {[
            [stats.products.toLocaleString("en-US"), "IKEA products"],
            [stats.manuals.toLocaleString("en-US"), "3D manuals"],
            ["14", "kinds of room"],
          ].map(([n, label]) => (
            <div
              key={label}
              className="border-t-[1.5px] border-foreground pt-3"
            >
              <dd className="num text-3xl font-extrabold tracking-tight">
                {n}
              </dd>
              <dt className="text-sm text-muted-foreground">{label}</dt>
            </div>
          ))}
        </dl>
      </aside>
    </main>
  )
}
