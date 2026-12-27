"use client"

import * as React from "react"
import {
  BoxIcon,
  CameraIcon,
  CheckIcon,
  DownloadIcon,
  FrameIcon,
  LayoutDashboardIcon,
  Loader2Icon,
  TriangleAlertIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"
import { PRODUCTS } from "@/lib/catalog"
import { IMAGE_MODELS } from "@/lib/options"
import { cn } from "@/lib/utils"
import type { Angle } from "@/lib/three/space"
import type { Shot } from "./state"

const ANGLES: { id: Angle; label: string; icon: typeof BoxIcon }[] = [
  { id: "corner", label: "Corner", icon: BoxIcon },
  { id: "front", label: "Straight on", icon: FrameIcon },
  { id: "above", label: "From above", icon: LayoutDashboardIcon },
]

const STAGES = [
  "Reading the 3D view",
  "Fetching the product photos",
  "Developing the picture",
  "Comparing the pieces with their photos",
  "Correcting what doesn’t match",
]

export function PhotoPanel({
  shots,
  pending,
  started,
  error,
  model,
  onModel,
  onShoot,
  angle,
  onAngle,
}: {
  shots: Shot[]
  pending: boolean
  started: number
  error: string | null
  model: string
  onModel: (m: string) => void
  onShoot: () => void
  angle: Angle | null
  onAngle: (a: Angle) => void
}) {
  const [now, setNow] = React.useState(0)
  const [compare, setCompare] = React.useState<string | null>(null)
  React.useEffect(() => {
    if (!pending) return
    const t = setInterval(() => setNow(Date.now()), 500)
    return () => clearInterval(t)
  }, [pending])
  const secs = pending ? Math.max(0, Math.round((now - started) / 1000)) : 0
  const stage = secs < 3 ? 0 : secs < 7 ? 1 : secs < 55 ? 2 : secs < 75 ? 3 : 4
  return (
    <div className="scroll-slim flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto p-4">
      <div
        role="group"
        aria-label="Angle"
        className="grid grid-cols-3 gap-1.5 text-xs font-bold"
      >
        {ANGLES.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            type="button"
            aria-pressed={angle === id}
            onClick={() => onAngle(id)}
            className="flex flex-col items-center gap-1.5 rounded-xl border-[1.5px] border-border py-2.5 transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-sun aria-pressed:text-[#111]"
          >
            <Icon className="size-4.5" />
            {label}
          </button>
        ))}
      </div>
      <p className="text-sm leading-snug">
        Turn the room or walk to frame it yourself. Every IKEA piece in the
        frame is then compared with its product photo, and the result is listed
        under the picture.
      </p>
      <div className="flex gap-2">
        <Select value={model} onValueChange={onModel}>
          <SelectTrigger className="min-w-0 flex-1" aria-label="Image model">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {IMAGE_MODELS.map((m) => (
              <SelectItem key={m.id} value={m.id}>
                {m.label}
                <span className="ml-auto pl-2 text-xs text-muted-foreground">
                  {m.note}
                </span>
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Button onClick={onShoot} disabled={pending}>
          {pending ? <Loader2Icon className="animate-spin" /> : <CameraIcon />}
          Take photo
        </Button>
      </div>
      {pending && (
        <div className="frame overflow-hidden" role="status">
          <div className="squared grid aspect-3/2 place-items-center bg-muted">
            <CameraIcon className="size-10 animate-pulse" />
          </div>
          <p className="flex items-center justify-between p-3 text-sm font-bold">
            {STAGES[stage]}
            <span className="num text-muted-foreground">{secs} s</span>
          </p>
        </div>
      )}
      {error && !pending && (
        <p
          role="alert"
          className="flex gap-2 rounded-xl border-[1.5px] border-destructive p-3 text-sm font-bold"
        >
          <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
          {error}
        </p>
      )}
      {!shots.length && !pending && !error && (
        <div className="squared grid aspect-3/2 place-items-center rounded-xl border-[1.5px] border-dashed border-foreground/40 text-center text-sm font-bold text-muted-foreground">
          Your photos land here
        </div>
      )}
      {shots.length > 0 && (
        <p className="text-xs text-muted-foreground">
          Photos stay in this tab until you close it. Download the ones you
          like.
        </p>
      )}
      {shots.map((s) => {
        const good = s.checks.filter((c) => c.ok).length
        const showing = compare === s.id ? s.view : s.image
        return (
          <figure key={s.id} className="frame overflow-hidden">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={showing}
              alt={compare === s.id ? "The 3D view" : "Photo of the room"}
              className="aspect-3/2 w-full object-cover"
            />
            <figcaption className="flex flex-col gap-3 p-3">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  aria-pressed={compare === s.id}
                  onClick={() => setCompare((c) => (c === s.id ? null : s.id))}
                  className="rounded-full border-[1.5px] border-foreground px-3 py-1.5 text-xs font-bold aria-pressed:bg-foreground aria-pressed:text-background"
                >
                  {compare === s.id ? "Show the photo" : "Show the 3D view"}
                </button>
                <a
                  href={s.image}
                  download="roomkit-photo.png"
                  className="ml-auto grid size-8.5 place-items-center rounded-full border-[1.5px] border-foreground hover:bg-foreground hover:text-background"
                  aria-label="Download the photo"
                >
                  <DownloadIcon className="size-4" />
                </a>
              </div>
              {s.unchecked.length > 0 && (
                <p className="flex gap-2 text-xs">
                  <TriangleAlertIcon className="mt-px size-3.5 shrink-0" />
                  <span>
                    {s.checks.length ? (
                      <>
                        Not checked:{" "}
                        <b>
                          {s.unchecked
                            .map((id) => PRODUCTS.get(id)?.name ?? id)
                            .join(", ")}
                        </b>
                        . Compare with the 3D view.
                      </>
                    ) : (
                      "The check didn’t work for this photo. Compare it with the 3D view."
                    )}
                  </span>
                </p>
              )}
              {s.checks.length > 0 && (
                <details className="text-sm">
                  <summary className="font-bold">
                    {good} of {s.checks.length} checked pieces match their IKEA
                    photo
                    {s.passes > 1 && ", after one correction"}
                  </summary>
                  <ul className="mt-2 flex flex-col gap-1.5 text-xs">
                    {s.checks.map((c) => (
                      <li key={c.productId} className="flex gap-2">
                        {c.ok ? (
                          <CheckIcon className="mt-px size-3.5 shrink-0 text-good" />
                        ) : (
                          <TriangleAlertIcon className="mt-px size-3.5 shrink-0 text-destructive" />
                        )}
                        <span>
                          <b>{PRODUCTS.get(c.productId)?.name}</b>{" "}
                          <span className={cn(c.ok && "text-muted-foreground")}>
                            {c.note}
                          </span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              )}
            </figcaption>
          </figure>
        )
      })}
    </div>
  )
}
