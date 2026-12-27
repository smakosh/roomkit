"use client"

import * as React from "react"
import Link from "next/link"

import { HomeCard } from "@/components/home-card"
import { Button } from "@/components/ui/button"
import { useSeen } from "@/hooks/use-seen"
import type { Home } from "@/lib/types"

export function SharedHomes() {
  const [box, seen] = useSeen<HTMLElement>("900px")
  const [homes, setHomes] = React.useState<Home[]>([])
  React.useEffect(() => {
    if (!seen) return
    fetch("/api/homes")
      .then((res) => (res.ok ? res.json() : { homes: [] }))
      .then((found) => setHomes(found.homes))
      .catch(() => {})
  }, [seen])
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
