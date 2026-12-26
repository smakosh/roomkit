"use client"

import * as React from "react"
import { MoveHorizontalIcon } from "lucide-react"

export function PhotoSlider() {
  const [at, setAt] = React.useState(52)
  return (
    <div className="frame relative aspect-3/2 overflow-hidden select-none">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/landing/photo.jpg"
        alt="Generated photo of the living room"
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover"
      />
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/landing/view.jpg"
        alt="The same room in the 3D view"
        loading="lazy"
        className="absolute inset-0 h-full w-full object-cover"
        style={{ clipPath: `inset(0 ${100 - at}% 0 0)` }}
      />
      <span className="absolute bottom-3 left-3 rounded-full border-[1.5px] border-[#111] bg-white px-3 py-1 text-xs font-bold text-[#111]">
        3D view
      </span>
      <span className="absolute right-3 bottom-3 rounded-full border-[1.5px] border-[#111] bg-sun px-3 py-1 text-xs font-bold text-[#111]">
        Photo
      </span>
      <span
        aria-hidden
        className="pointer-events-none absolute inset-y-0 w-[3px] -translate-x-1/2 bg-white"
        style={{ left: `${at}%` }}
      >
        <span className="absolute top-1/2 left-1/2 grid size-11 -translate-1/2 place-items-center rounded-full border-[1.5px] border-[#111] bg-white text-[#111]">
          <MoveHorizontalIcon className="size-5" />
        </span>
      </span>
      <input
        type="range"
        min={2}
        max={98}
        value={at}
        onChange={(e) => setAt(Number(e.target.value))}
        aria-label="Compare the 3D view with the photo"
        className="absolute inset-0 h-full w-full cursor-ew-resize opacity-0"
      />
    </div>
  )
}
