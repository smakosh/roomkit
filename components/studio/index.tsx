"use client"

import * as React from "react"
import dynamic from "next/dynamic"
import { useSearchParams } from "next/navigation"
import { Loader2Icon } from "lucide-react"

import type { HeaderUser } from "@/components/site-header"
import type { Home } from "@/lib/types"
import { uid } from "@/lib/utils"

const Editor = dynamic(() => import("./studio").then((m) => m.Studio), {
  ssr: false,
  loading: () => (
    <div className="squared grid h-svh place-items-center bg-bench">
      <span className="flex items-center gap-2 text-sm font-bold">
        <Loader2Icon className="size-4 animate-spin" />
        Unpacking your home
      </span>
    </div>
  ),
})

export function Studio({
  home,
  ...rest
}: {
  home: Home | null
  user: HeaderUser | null
  country: string
}) {
  const url = useSearchParams().get("home")
  const start = () => ({ url, home, id: home?.id ?? uid() })
  const [open, setOpen] = React.useState(start)
  if (open.url !== url) setOpen(url === open.id ? { ...open, url } : start())
  return <Editor key={open.id} id={open.id} initialHome={open.home} {...rest} />
}
