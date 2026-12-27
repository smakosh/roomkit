"use client"

import * as React from "react"
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ExternalLinkIcon,
  Loader2Icon,
  PauseIcon,
  PlayIcon,
  TriangleAlertIcon,
  UsersIcon,
  XIcon,
} from "lucide-react"

import { HardwareIcon, ToolIcon } from "@/components/hardware-icon"
import { useTheme } from "@/components/theme-provider"
import { Button } from "@/components/ui/button"
import { DialogScreen } from "@/components/ui/dialog"
import type { Manual } from "@/lib/assembly/types"
import { modelOf } from "@/lib/scene/pieces"
import type { AssemblyStage } from "@/lib/three/assembly"
import type { Product } from "@/lib/types"
import { scrollPast } from "@/lib/utils"

export type SavedManual = Manual & { books: string[] }

const TOOL_NAME: Record<string, string> = {
  hands: "By hand",
  "hex-key": "Hex key",
  phillips: "Cross screwdriver",
  flat: "Flat screwdriver",
  hammer: "Hammer",
  mallet: "Mallet",
  spanner: "Spanner",
  pliers: "Pliers",
  drill: "Drill",
  pencil: "Pencil",
  level: "Spirit level",
  knife: "Knife",
}
const KIND_NAME: Record<string, string> = {
  "cam-bolt": "cam bolt",
  "cam-lock": "cam lock",
  "barrel-nut": "barrel nut",
  "shelf-pin": "shelf pin",
  "wall-plug": "wall plug",
  "hex-key": "hex key",
  confirmat: "long screw",
  angle: "bracket",
  other: "part",
}

const manuals = new Map<string, Promise<SavedManual>>()
export function loadManual(key: string) {
  const hit = manuals.get(key)
  if (hit) return hit
  const job = fetch(`/manuals/${key}.json`).then((r) => {
    if (!r.ok) throw new Error(`Manual ${key} is missing`)
    return r.json() as Promise<SavedManual>
  })
  job.catch(() => manuals.delete(key))
  manuals.set(key, job)
  return job
}

export const minutesText = (m: number) =>
  m < 60 ? `${m} min` : `${Math.round((m / 60) * 2) / 2} h`

function Bubble({
  code,
  count,
  manual,
}: {
  code: string
  count: number
  manual: Manual
}) {
  const kind = manual.hardware.find((h) => h.code === code)?.kind ?? "screw"
  return (
    <figure className="flex w-[5.6rem] flex-col items-center gap-1.5 text-center">
      <div className="relative grid size-[5.2rem] place-items-center rounded-full border-[1.5px] border-foreground bg-background">
        <HardwareIcon kind={kind} className="size-11" />
        <span className="num absolute -top-1 -right-1.5 rounded-full border-[1.5px] border-foreground bg-sun px-1.5 text-sm font-extrabold text-[#111]">
          {count}×
        </span>
      </div>
      <figcaption className="text-xs leading-tight">
        <span className="block font-bold">{KIND_NAME[kind] ?? kind}</span>
        <span className="num text-muted-foreground">{code}</span>
      </figcaption>
    </figure>
  )
}

interface GuideProps {
  product: Product
  onClose?: () => void
  inline?: boolean
}

export function ManualView(props: GuideProps) {
  if (props.inline) return <Guide {...props} />
  return (
    <DialogScreen label={`Build ${props.product.name}`} onClose={props.onClose}>
      <Guide {...props} />
    </DialogScreen>
  )
}

function Guide({ product, onClose, inline = false }: GuideProps) {
  const key = product.manual?.key
  const { resolvedTheme } = useTheme()
  const canvas = React.useRef<HTMLCanvasElement>(null)
  const stage = React.useRef<AssemblyStage | null>(null)
  const bar = React.useRef<HTMLSpanElement>(null)
  const rail = React.useRef<HTMLOListElement>(null)
  const [manual, setManual] = React.useState<SavedManual | null>(null)
  const [failed, setFailed] = React.useState(false)
  const [ready, setReady] = React.useState(false)
  const [index, setIndex] = React.useState(0)
  const [playing, setPlaying] = React.useState(false)
  const [auto, setAuto] = React.useState(false)
  const [real, setReal] = React.useState(false)
  const autoRef = React.useRef(auto)
  const last = (manual?.steps.length ?? 1) - 1

  React.useEffect(() => {
    if (!key) return
    let gone = false
    loadManual(key)
      .then((m) => !gone && setManual(m))
      .catch(() => !gone && setFailed(true))
    return () => {
      gone = true
    }
  }, [key])

  React.useEffect(() => {
    if (!manual || !canvas.current) return
    let live: AssemblyStage | null = null
    let gone = false
    let timer: ReturnType<typeof setTimeout>
    import("@/lib/three/assembly")
      .then(({ AssemblyStage }) => {
        if (gone || !canvas.current) return
        live = new AssemblyStage(canvas.current, {
          onProgress: (t) => {
            if (bar.current) bar.current.style.transform = `scaleX(${t})`
          },
          onDone: () => {
            setPlaying(false)
            if (!autoRef.current) return
            timer = setTimeout(
              () => setIndex((i) => Math.min(manual.steps.length - 1, i + 1)),
              550
            )
          },
        })
        if (inline) canvas.current.style.touchAction = "pan-y"
        live.load(modelOf(product, product.dims, undefined, true), manual)
        stage.current = live
        setReady(true)
      })
      .catch(() => setFailed(true))
    return () => {
      gone = true
      clearTimeout(timer)
      live?.dispose()
      stage.current = null
      setReady(false)
    }
  }, [manual, product, inline])

  React.useEffect(() => {
    autoRef.current = auto
  }, [auto])
  React.useEffect(() => {
    if (!ready) return
    const dark = resolvedTheme === "dark"
    stage.current?.setInk(
      dark ? "#eef3f8" : "#141414",
      dark ? "#173150" : "#ffffff"
    )
  }, [ready, resolvedTheme])
  React.useEffect(() => {
    if (ready) stage.current?.setLook(real ? "real" : "drawing")
  }, [ready, real])
  React.useEffect(() => {
    if (!ready) return
    const s = stage.current
    s?.go(index)
    s?.play()
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setPlaying(true)
    const el = rail.current?.children[index] as HTMLElement | undefined
    if (el && rail.current)
      rail.current.scrollTo({
        top: el.offsetTop - rail.current.clientHeight / 2 + el.clientHeight / 2,
        behavior: "smooth",
      })
  }, [ready, index])

  const move = React.useCallback(
    (d: number) => setIndex((i) => Math.min(last, Math.max(0, i + d))),
    [last]
  )
  const toggle = React.useCallback(() => {
    if (playing) {
      setAuto(false)
      setPlaying(false)
      stage.current?.play(false)
      return
    }
    setAuto(true)
    setPlaying(true)
    stage.current?.play(true)
  }, [playing])

  React.useEffect(() => {
    if (inline) return
    const key2 = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight") move(1)
      if (e.key === "ArrowLeft") move(-1)
      if (e.key === " ") {
        e.preventDefault()
        toggle()
      }
    }
    window.addEventListener("keydown", key2)
    return () => window.removeEventListener("keydown", key2)
  }, [inline, move, toggle])

  const step = manual?.steps[index]
  const book =
    manual && step ? (manual.books[step.m - 1] ?? manual.books[0]) : ""

  return (
    <div
      data-manual={key}
      className="flex h-full flex-col bg-background text-foreground"
    >
      <header className="flex items-center gap-4 border-b-[1.5px] border-foreground px-4 py-3 sm:px-6">
        <div className="min-w-0">
          <h2 className="caps truncate text-xl leading-none sm:text-2xl">
            {product.name}
          </h2>
          <p className="mt-1 truncate text-xs text-muted-foreground sm:text-sm">
            {product.type}
            {manual &&
              ` · ${manual.steps.length} steps · about ${minutesText(manual.minutes)}`}
          </p>
        </div>
        <div className="ml-auto flex items-center gap-2">
          <div
            role="group"
            aria-label="Look"
            className="hidden rounded-full border-[1.5px] border-foreground p-0.5 sm:flex"
          >
            {[false, true].map((v) => (
              <button
                key={String(v)}
                type="button"
                aria-pressed={real === v}
                onClick={() => setReal(v)}
                className="rounded-full px-3 py-1.5 text-xs font-bold aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {v ? "Real" : "Line drawing"}
              </button>
            ))}
          </div>
          {onClose && (
            <Button
              variant="outline"
              size="icon-sm"
              aria-label="Close the manual"
              onClick={onClose}
            >
              <XIcon />
            </Button>
          )}
        </div>
      </header>

      <div className="grid min-h-0 flex-1 grid-rows-[minmax(0,1fr)_auto] lg:grid-cols-[minmax(0,1fr)_23rem] lg:grid-rows-1">
        <div className="relative min-h-0">
          <canvas
            ref={canvas}
            onWheelCapture={inline ? scrollPast : undefined}
            aria-label={step ? step.title : "Assembly"}
            className="absolute inset-0 h-full w-full touch-none"
          />
          {step && (
            <div className="pointer-events-none absolute top-4 left-4 max-w-[70%] sm:top-6 sm:left-7">
              <span className="step-no block text-[clamp(3rem,8vw,6.5rem)]">
                {step.no || index + 1}
              </span>
            </div>
          )}
          {step && step.hw.length > 0 && (
            <div className="absolute right-3 bottom-4 left-3 flex flex-wrap justify-end gap-2 sm:right-6 sm:bottom-6 sm:gap-3">
              {step.hw.map(([code, count], i) => (
                <Bubble
                  key={`${code}-${i}`}
                  code={code}
                  count={count}
                  manual={manual!}
                />
              ))}
            </div>
          )}
          {!ready && (
            <div className="absolute inset-0 grid place-items-center">
              {failed || !key ? (
                <p className="font-bold">This manual didn’t open. Try again.</p>
              ) : (
                <span className="flex items-center gap-2 text-sm font-bold">
                  <Loader2Icon className="size-4 animate-spin" />
                  Opening the manual
                </span>
              )}
            </div>
          )}
        </div>

        <aside className="flex min-h-0 flex-col border-t-[1.5px] border-foreground lg:border-t-0 lg:border-l-[1.5px]">
          {step && (
            <div className="flex flex-col gap-3 p-4 sm:p-6">
              <h3 className="text-xl leading-tight sm:text-2xl">
                {step.title}
              </h3>
              <p className="text-[0.95rem] leading-snug sm:text-base">
                {step.text}
              </p>
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                {step.tool && (
                  <span className="flex items-center gap-1.5 rounded-full bg-muted px-3 py-1.5">
                    <ToolIcon tool={step.tool} className="size-4" />
                    {TOOL_NAME[step.tool]}
                  </span>
                )}
                {step.two && (
                  <span className="flex items-center gap-1.5 rounded-full bg-sun px-3 py-1.5 text-[#111]">
                    <UsersIcon className="size-3.5" />
                    Two people
                  </span>
                )}
                {book && (
                  <a
                    href={`${book}#page=${step.page}`}
                    target="_blank"
                    rel="noreferrer"
                    className="flex items-center gap-1.5 rounded-full border-[1.5px] border-foreground px-3 py-1.5 hover:bg-foreground hover:text-background"
                  >
                    IKEA manual, page {step.page}
                    <ExternalLinkIcon className="size-3.5" />
                  </a>
                )}
              </div>
              {step.note && (
                <p className="flex gap-2 rounded-xl border-[1.5px] border-foreground p-3 text-sm font-bold">
                  <TriangleAlertIcon className="mt-0.5 size-4 shrink-0" />
                  {step.note}
                </p>
              )}
            </div>
          )}
          <ol
            ref={rail}
            className="scroll-slim relative hidden min-h-0 flex-1 overflow-y-auto border-t border-border py-2 lg:block"
          >
            {manual?.steps.map((s, i) => (
              <li key={i}>
                <button
                  type="button"
                  aria-current={i === index ? "step" : undefined}
                  onClick={() => setIndex(i)}
                  className="flex w-full items-baseline gap-3 px-6 py-2 text-left text-sm transition-colors hover:bg-muted aria-[current=step]:bg-sun aria-[current=step]:text-[#111]"
                >
                  <span className="num w-9 shrink-0 font-extrabold">
                    {s.no || i + 1}
                  </span>
                  <span className={i < index ? "opacity-55" : ""}>
                    {s.title}
                  </span>
                </button>
              </li>
            ))}
          </ol>
          <div className="flex items-center gap-2 border-t border-border p-3 sm:px-6 sm:py-4">
            <Button
              variant="outline"
              size="icon"
              aria-label="Previous step"
              aria-disabled={index === 0}
              className="aria-disabled:opacity-35"
              onClick={() => move(-1)}
            >
              <ChevronLeftIcon />
            </Button>
            <Button
              size="icon"
              aria-label={playing ? "Pause" : "Play"}
              onClick={toggle}
            >
              {playing ? (
                <PauseIcon className="fill-current" />
              ) : (
                <PlayIcon className="fill-current" />
              )}
            </Button>
            <div
              className="mx-1 h-2 flex-1 overflow-hidden rounded-full bg-secondary"
              aria-hidden
            >
              <span
                ref={bar}
                className="block h-full origin-left bg-foreground"
                style={{ transform: "scaleX(0)" }}
              />
            </div>
            <span className="num min-w-10 text-right text-sm font-bold">
              {manual && `${index + 1}/${last + 1}`}
            </span>
            <Button
              variant="outline"
              size="icon"
              aria-label="Next step"
              aria-disabled={index === last}
              className="aria-disabled:opacity-35"
              onClick={() => move(1)}
            >
              <ChevronRightIcon />
            </Button>
          </div>
        </aside>
      </div>
    </div>
  )
}
