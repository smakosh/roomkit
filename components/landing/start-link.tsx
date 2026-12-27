"use client"

import Link from "next/link"
import { ArrowRightIcon } from "lucide-react"

import { useViewer } from "@/components/site-header"
import { Button } from "@/components/ui/button"

export function StartLink({ variant }: { variant?: "sun" }) {
  return (
    <Button asChild size="xl" variant={variant}>
      <Link href={useViewer() ? "/studio" : "/signup"}>
        Build my room
        <ArrowRightIcon />
      </Link>
    </Button>
  )
}
