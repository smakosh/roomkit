"use client"

import dynamic from "next/dynamic"
import { Loader2Icon } from "lucide-react"

export const Studio = dynamic(() => import("./studio").then((m) => m.Studio), {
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
