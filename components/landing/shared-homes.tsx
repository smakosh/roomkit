"use client"

import * as React from "react"
import Link from "next/link"

import { HomeCard } from "@/components/home-card"
import { Button } from "@/components/ui/button"
import type { Home } from "@/lib/types"

export function SharedHomes() {
  const box = React.useRef<HTMLElement>(null)
  const [homes, setHomes] = React.useState<Home[]>([])
  React.useEffect(() => {
    const el = box.current
    if (!el) return
    const io = new IntersectionObserver(
      async ([e]) => {
        if (!e.isIntersecting) return
        io.disconnect()
        const res = await fetch("/api/homes").catch(() => null)
        if (res?.ok) setHomes((await res.json()).homes)
      },
      { rootMargin: "900px" }
    )
    io.observe(el)
    return () => io.disconnect()
  }, [])
  return (
    <section ref={box}>
      {homes.length > 0 && (
        <div className="shell pb-(--section)">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 className="text-3xl sm:text-4xl">Homes people shared</h2>
            <Button asChild variant="outline" size="sm">
              <Link href="/explore">See them all</Link>
            </Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {homes.map((h) => (
              <HomeCard key={h.id} home={h} href={`/h/${h.slug}`} />
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
