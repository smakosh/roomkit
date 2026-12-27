"use client"

import * as React from "react"
import Link from "next/link"
import {
  BoxIcon,
  CheckIcon,
  CloudAlertIcon,
  FootprintsIcon,
  HammerIcon,
  LampIcon,
  LayersIcon,
  Link2Icon,
  Loader2Icon,
  MoonIcon,
  PencilRulerIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  RotateCwIcon,
  Share2Icon,
  SunIcon,
  SunsetIcon,
  Trash2Icon,
  Undo2Icon,
  XIcon,
} from "lucide-react"
import { toast } from "sonner"

import { setCountry } from "@/app/actions"
import { Mark, Price } from "@/components/brand"
import { CountryPicker } from "@/components/country-picker"
import { Drawing } from "@/components/drawing"
import {
  DEFAULT_ENGINE,
  engineModel,
  type EngineState,
} from "@/components/engine-picker"
import { ManualView } from "@/components/manual-view"
import {
  AccountMenu,
  ThemeButton,
  type HeaderUser,
} from "@/components/site-header"
import {
  SpaceView,
  type SpaceHandle,
  type SpaceInput,
  type Viewfinder,
} from "@/components/space-view"
import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { useLocalized } from "@/hooks/use-localized"
import { PRODUCTS, registerProducts } from "@/lib/catalog"
import {
  addProduct,
  lostWith,
  pieceName,
  removePiece,
  removeProduct,
  RUN,
  swapProduct,
  whyFull,
  type RoomEdit,
} from "@/lib/edit"
import { linesOf, roomName, sumOf } from "@/lib/home"
import {
  duplicate,
  hostOf,
  isFixture,
  movePiece,
  rotatePiece,
  sideName,
  type Composition,
} from "@/lib/layout"
import { LIMITS } from "@/lib/limits"
import { IMAGE_MODELS, LIGHTING_OPTIONS } from "@/lib/options"
import type { Quarter } from "@/lib/scene"
import type { Answers, Design, Home, Lighting, Product } from "@/lib/types"
import { cn } from "@/lib/utils"
import { AskBar } from "./ask-bar"
import { CatalogDialog } from "./catalog-dialog"
import { PhotoPanel } from "./photo-panel"
import { PiecesPanel, type PieceActions } from "./pieces-panel"
import { PlanDrawing } from "./plan-drawing"
import { RoomPanel } from "./room-panel"
import { ShoppingList } from "./shopping-list"
import { useStudio, type RoomState, type Shot } from "./state"
import { Wizard } from "./wizard"

type ViewMode = "drawing" | "orbit" | "walk"
type Tab = "pieces" | "room" | "photo"

const LIGHT_ICON: Record<Lighting, typeof SunIcon> = {
  daylight: SunIcon,
  golden: SunsetIcon,
  evening: LampIcon,
  night: MoonIcon,
}

const VIEWS: { id: ViewMode; label: string; icon: typeof BoxIcon }[] = [
  { id: "drawing", label: "Drawing", icon: PencilRulerIcon },
  { id: "orbit", label: "3D", icon: BoxIcon },
  { id: "walk", label: "Walk", icon: FootprintsIcon },
]

const FREE_AIM: Viewfinder = { angle: "above", at: 0 }
const HOME_FULL = `A home holds ${LIMITS.rooms} rooms. Delete one first.`

function describePieces(c: Composition, inView: string[]) {
  const seen = new Map<string, { count: number; where: string }>()
  for (const p of c.placed) {
    if (!inView.includes(p.key)) continue
    const had = seen.get(p.productId)
    if (had) {
      had.count++
      continue
    }
    const host = hostOf(p, c.placed)
    const side = sideName(p, c)
    seen.set(p.productId, {
      count: 1,
      where: host
        ? `Stands on the ${pieceName(host.productId)}`
        : p.mount === "ceiling"
          ? "Hangs from the ceiling"
          : p.mount === "rug"
            ? "Lies on the floor"
            : p.mount === "wall"
              ? `Mounted on the ${side ?? "back"} wall`
              : side
                ? `Stands against the ${side} wall`
                : "Stands free in the room",
    })
  }
  return [...seen].map(([productId, v]) => ({ productId, ...v }))
}

export function Studio({
  id,
  initialHome,
  user,
  country: initialCountry,
}: {
  id: string
  initialHome: Home | null
  user: HeaderUser | null
  country: string
}) {
  const s = useStudio(id, initialHome, initialCountry)
  const { meta, rooms, floorId, activeId } = s
  const country = meta.country
  const [view, setView] = React.useState<ViewMode>("drawing")
  const [joined, setJoined] = React.useState<{ lead: string | null } | null>(
    null
  )
  const [tab, setTab] = React.useState<Tab>("pieces")
  const whole = Boolean(joined) && tab !== "photo"
  const [selected, setSelected] = React.useState<string | null>(null)
  const [wizard, setWizard] = React.useState<{
    replace?: string
    draft?: Partial<Answers>
  } | null>(() => (rooms.length ? null : {}))
  const [engine, setEngine] = React.useState<EngineState>(DEFAULT_ENGINE)
  const [busy, setBusy] = React.useState(false)
  const [error, setError] = React.useState<string | null>(null)
  const [born, setBorn] = React.useState({ id: "", n: 0, falling: false })
  const [catalog, setCatalog] = React.useState<{ swap?: Product } | null>(null)
  const [building, setBuilding] = React.useState<Product | null>(null)
  const [list, setList] = React.useState(false)
  const [model, setModel] = React.useState<string>(IMAGE_MODELS[0].id)
  const [shooting, setShooting] = React.useState<Record<string, number>>({})
  const [photoError, setPhotoError] = React.useState<{
    room: string
    text: string
  } | null>(null)
  const [draft, setDraft] = React.useState<{
    id: string
    composition: Composition
  } | null>(null)
  const [aim, setAim] = React.useState<Viewfinder>(FREE_AIM)
  const space = React.useRef<SpaceHandle>(null)
  const tabs = React.useRef<HTMLElement>(null)
  React.useEffect(() => {
    tabs.current
      ?.querySelector("[aria-pressed=true]")
      ?.scrollIntoView({ block: "nearest", inline: "nearest" })
  }, [floorId])

  const onFloor = React.useMemo(
    () => rooms.filter((r) => r.floorId === floorId),
    [rooms, floorId]
  )
  const room = onFloor.find((r) => r.id === activeId) ?? null
  const nameOf = React.useCallback(
    (r: RoomState) => roomName(r as never, rooms as never),
    [rooms]
  )
  const { get: local } = useLocalized(
    country,
    React.useMemo(
      () => [
        ...new Set(
          rooms.flatMap((r) => r.design.items.map((i) => i.productId))
        ),
      ],
      [rooms]
    )
  )

  const live = room
    ? draft?.id === room.id
      ? draft.composition
      : room.composition
    : null
  const edit: RoomEdit | null = room ? s.editOf(room) : null
  const change = (next: RoomEdit, ...asked: string[]) => {
    if (!room || !edit) return
    setDraft(null)
    s.apply(room.id, next)
    const lost = asked.length ? lostWith(edit, next, asked).map(pieceName) : []
    if (lost.length)
      s.offerUndo(
        `${lost.join(" and ")} had nowhere else to stand and left too`
      )
  }
  const setComposition = (composition: Composition) => {
    if (!room) return
    setDraft(null)
    s.update(room.id, { composition })
  }

  const select = (key: string | null) => {
    if (tab === "photo") return
    setSelected(key)
    if (key) setTab("pieces")
  }

  const generate = async (answers: Answers) => {
    setBusy(true)
    setError(null)
    try {
      const res = await fetch("/api/design", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          mode: engine.mode,
          model: engineModel(engine),
          answers,
        }),
      })
      const data = (await res.json()) as Design & { error?: string }
      if (!res.ok) throw new Error(data.error ?? "That didn’t work. Try again.")
      const id = s.addRoom(answers, data, wizard?.replace)
      if (!id) throw new Error(HOME_FULL)
      setWizard(null)
      setSelected(null)
      setJoined(null)
      setView("drawing")
      setTab("pieces")
      setBorn((b) => ({ id, n: b.n + 1, falling: true }))
      setTimeout(() => setBorn((b) => ({ ...b, falling: false })), 2600)
    } catch (e) {
      setError(e instanceof Error ? e.message : "That didn’t work. Try again.")
    } finally {
      setBusy(false)
    }
  }

  const actions: PieceActions = {
    onSelect: select,
    onRotate: (key) => {
      if (!room) return
      const next = rotatePiece(room.composition, key)
      if (next?.ok) setComposition(next.composition)
      else toast("There’s no room to turn it there")
    },
    onDuplicate: (key) => {
      if (!room || !edit) return
      const full = whyFull(edit, key.split("#")[0])
      const next = full ? null : duplicate(room.composition, key)
      if (next) setComposition(next)
      else toast(full ?? "No space for one more")
    },
    onRemoveOne: (key) => {
      if (edit) change(removePiece(edit, key), key.split("#")[0])
      setSelected(null)
    },
    onRemove: (id) => {
      if (edit) change(removeProduct(edit, id), id)
      setSelected(null)
    },
    onSwap: (swap) => setCatalog({ swap }),
    onBuild: setBuilding,
    onTint: (id, color) => {
      if (!edit) return
      const tints = { ...edit.finish?.tints }
      if (color) tints[id] = color
      else delete tints[id]
      change({ ...edit, finish: { ...edit.finish, tints } })
    },
    onAdd: () => setCatalog({}),
    onList: () => setList(true),
  }

  const pick = (product: Product) => {
    if (!edit) return
    registerProducts([product])
    const swap = catalog?.swap
    const full = swap ? null : whyFull(edit, product.id)
    if (full) {
      toast(full)
      return
    }
    const next = swap
      ? swapProduct(
          edit,
          swap.id,
          product,
          `It took the place of ${isFixture({ productId: swap.id }) ? swap.name.toLowerCase() : `the ${swap.name}`}.`
        )
      : addProduct(edit, product, "You added it.")
    if (!next) {
      toast(`${product.name} doesn’t fit in this room any more`)
      return
    }
    change(next, product.id, ...(swap ? [swap.id] : []))
    setCatalog(null)
    setSelected(
      next.composition.placed.find((p) => p.productId === product.id)?.key ??
        null
    )
  }

  const nudge = (key: string, dx: number, dz: number) => {
    if (!room) return
    const p = room.composition.placed.find((q) => q.key === key)
    if (!p) return
    const next = movePiece(
      room.composition,
      key,
      p.x + p.w / 2 + dx,
      p.z + p.d / 2 + dz,
      { settle: true, turn: p.turn }
    )
    if (next?.ok) setComposition(next.composition)
  }

  const keys = React.useRef<(e: KeyboardEvent) => void>(() => {})
  React.useEffect(() => {
    keys.current = (e) => {
      const el = e.target as HTMLElement | null
      if (el?.closest("input,textarea,select,[role=dialog],[role=slider]"))
        return
      if ((e.metaKey || e.ctrlKey) && e.key === "z") {
        e.preventDefault()
        s.undo()
        return
      }
      if (view === "walk") return
      if (e.key === "Escape") setSelected(null)
      if (!selected) return
      const q = room?.quarter ?? 0
      const step = e.shiftKey ? 25 : 5
      const arrow: Record<string, [number, number]> = {
        ArrowRight: [step, 0],
        ArrowLeft: [-step, 0],
        ArrowDown: [0, step],
        ArrowUp: [0, -step],
      }
      if (arrow[e.key]) {
        e.preventDefault()
        let [dx, dz] = arrow[e.key]
        for (let i = 0; i < q; i++) [dx, dz] = [-dz, dx]
        nudge(selected, dx, dz)
      }
      if (e.key === "r") actions.onRotate(selected)
      if (e.key === "Delete" || e.key === "Backspace")
        actions.onRemoveOne(selected)
    }
  })
  React.useEffect(() => {
    const on = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener("keydown", on)
    return () => window.removeEventListener("keydown", on)
  }, [])

  const inputs = React.useMemo<SpaceInput[]>(() => {
    const show = whole ? onFloor : room ? [room] : []
    return show.map((r) => ({
      id: r.id,
      name: nameOf(r),
      composition: draft?.id === r.id ? draft.composition : r.composition,
      palette: r.design.palette,
      quarter: r.quarter,
      ...(r.finish ? { finish: r.finish } : {}),
    }))
  }, [whole, onFloor, room, nameOf, draft])

  const lit =
    (whole && onFloor.find((r) => r.id === joined?.lead)) || room || onFloor[0]
  const lighting = lit?.design.lighting ?? "daylight"
  const setLighting = (l: Lighting) => {
    s.remember()
    for (const r of whole ? onFloor : room ? [room] : [])
      s.update(r.id, { design: { ...r.design, lighting: l } }, false)
  }

  const pose = (angle: Viewfinder["angle"]) => {
    if (view !== "orbit") setView("orbit")
    setAim((a) => ({ angle, at: a.at + 1 }))
  }
  const openTab = (next: Tab) => {
    setTab(next)
    if (next !== "photo") return
    setSelected(null)
    if (view === "drawing") setView("orbit")
    if (view !== "walk") pose("corner")
  }

  const shoot = async () => {
    if (!room) return
    setPhotoError(null)
    const taken = space.current?.capture(1536, 1024)
    if (!taken) return
    const pieces = describePieces(room.composition, taken.keys)
    if (!pieces.length) {
      setPhotoError({
        room: room.id,
        text: "There’s no furniture in the frame. Turn the room a little.",
      })
      return
    }
    setShooting((now) => ({ ...now, [room.id]: Date.now() }))
    try {
      const { products, ...design } = room.design
      void products
      const res = await fetch("/api/render", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          answers: room.answers,
          design,
          finish: room.finish,
          model,
          view: taken.image,
          pieces,
        }),
      })
      const data = (await res.json()) as Shot & { error?: string }
      if (!res.ok) throw new Error(data.error ?? "The photo didn’t develop.")
      s.addPhoto(room.id, {
        ...data,
        id: String(Date.now()),
        view: taken.image,
      })
    } catch (e) {
      setPhotoError({
        room: room.id,
        text:
          e instanceof Error
            ? e.message
            : "The photo didn’t develop. Try again.",
      })
    } finally {
      setShooting(({ [room.id]: _, ...others }) => {
        void _
        return others
      })
    }
  }

  const pickCountry = (code: string) => {
    s.setMeta((m) => ({ ...m, country: code }))
    void setCountry(code)
  }
  const newRoom = () => {
    if (rooms.length >= LIMITS.rooms) {
      toast(HOME_FULL)
      return
    }
    setError(null)
    setWizard({})
  }
  const openRoom = (id: string) => {
    s.setActiveId(id)
    setSelected(null)
    setJoined(null)
  }
  const total = sumOf(
    rooms.flatMap((r) => linesOf(r.design, r.composition)),
    local
  )
  const copyLink = async () => {
    const slug = meta.public ? meta.slug : await s.share(true)
    if (!slug) return
    await navigator.clipboard.writeText(`${window.location.origin}/h/${slug}`)
    toast.success("Link copied. Anyone who has it can look around.")
  }
  const chosen = selected
    ? room?.composition.placed.find((p) => p.key === selected)
    : null
  const chosenProduct = chosen ? PRODUCTS.get(chosen.productId) : null

  return (
    <div className="flex h-svh flex-col overflow-hidden bg-background">
      <header className="flex h-14 shrink-0 items-center gap-2 border-b-[1.5px] border-foreground px-3 sm:gap-3 sm:px-4">
        <Link href="/" aria-label="Roomkit home" className="shrink-0">
          <Mark className="size-8" />
        </Link>
        <input
          value={meta.title}
          onChange={(e) => s.setMeta((m) => ({ ...m, title: e.target.value }))}
          aria-label="Home name"
          maxLength={80}
          className="h-9 w-28 min-w-0 shrink rounded-lg border-[1.5px] border-transparent bg-transparent px-2 text-base font-extrabold tracking-tight outline-none hover:border-border focus:border-foreground sm:w-44"
        />
        <span
          className={cn(
            "shrink-0 text-muted-foreground",
            s.saving !== "failed" && "max-sm:hidden"
          )}
          aria-live="polite"
        >
          {s.saving === "saving" ? (
            <Loader2Icon className="size-4 animate-spin" aria-label="Saving" />
          ) : s.saving === "failed" ? (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label="Not saved. Try again"
              title={s.problem || "Not saved. Try again"}
              onClick={s.retry}
              className="text-destructive"
            >
              <CloudAlertIcon />
            </Button>
          ) : s.saving === "saved" ? (
            <CheckIcon className="size-4" aria-label="Saved" />
          ) : null}
        </span>
        <nav
          ref={tabs}
          aria-label="Floors"
          className="no-bar flex min-w-0 flex-1 items-center gap-1 overflow-x-auto"
        >
          {meta.floors.map((f) => (
            <span key={f.id} className="group relative shrink-0">
              <button
                type="button"
                aria-pressed={f.id === floorId}
                onClick={() => {
                  const first =
                    rooms.find((r) => r.floorId === f.id)?.id ?? null
                  s.setFloorId(f.id)
                  s.setActiveId(first)
                  if (joined) setJoined({ lead: first })
                  setSelected(null)
                }}
                className="rounded-full px-3.5 py-1.5 text-sm font-bold transition-colors hover:bg-foreground/8 aria-pressed:bg-foreground aria-pressed:text-background"
              >
                {f.name}
              </button>
              {meta.floors.length > 1 && f.id === floorId && (
                <button
                  type="button"
                  aria-label={`Delete ${f.name}`}
                  onClick={() => s.removeFloor(f.id)}
                  className="absolute -top-0.5 -right-0.5 hidden size-4.5 place-items-center rounded-full border-[1.5px] border-foreground bg-background group-hover:grid"
                >
                  <XIcon className="size-3" />
                </button>
              )}
            </span>
          ))}
          <Button
            variant="ghost"
            size="icon-xs"
            aria-label="Add a floor"
            title={
              meta.floors.length < LIMITS.floors
                ? "Add a floor"
                : `A home holds ${LIMITS.floors} floors`
            }
            disabled={meta.floors.length >= LIMITS.floors}
            onClick={s.addFloor}
          >
            <PlusIcon />
          </Button>
        </nav>
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label="Undo"
          disabled={!s.undoable}
          onClick={() => {
            s.undo()
            setSelected(null)
          }}
        >
          <Undo2Icon />
        </Button>
        <div className="hidden md:block">
          <CountryPicker value={country} onChange={pickCountry} />
        </div>
        <span className="hidden sm:block">
          <ThemeButton />
        </span>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button size="sm" disabled={!rooms.length || !s.stored}>
              <Share2Icon />
              <span className="hidden sm:inline">Share</span>
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-64">
            <DropdownMenuItem onSelect={() => void copyLink()}>
              <Link2Icon />
              Copy a link to walk through it
            </DropdownMenuItem>
            {meta.public && (
              <DropdownMenuItem
                onSelect={() =>
                  void s
                    .share(false)
                    .then((v) => v && toast("Only you can see it now"))
                }
              >
                <XIcon />
                Stop sharing
              </DropdownMenuItem>
            )}
          </DropdownMenuContent>
        </DropdownMenu>
        <AccountMenu user={user} />
      </header>

      <div className="grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)_minmax(0,44svh)] lg:grid-cols-[13.5rem_minmax(0,1fr)_25rem] lg:grid-rows-1">
        <aside className="flex min-h-0 flex-col border-border bg-background max-lg:border-b lg:border-r-[1.5px] lg:border-foreground">
          <ul className="no-bar flex gap-2 overflow-x-auto p-2.5 lg:min-h-0 lg:flex-1 lg:flex-col lg:overflow-y-auto lg:p-3">
            {onFloor.map((r) => (
              <li key={r.id} className="shrink-0">
                <button
                  type="button"
                  aria-pressed={r.id === activeId && !whole}
                  onClick={() => openRoom(r.id)}
                  className="flex items-center gap-2 rounded-xl border-[1.5px] border-border p-2 text-left transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-sun aria-pressed:text-[#111] lg:w-full lg:flex-col lg:items-stretch"
                >
                  <span aria-hidden className="hidden lg:block">
                    <Drawing
                      composition={r.composition}
                      palette={r.design.palette}
                      quarter={r.quarter}
                      {...(r.finish ? { finish: r.finish } : {})}
                      label={nameOf(r)}
                      className="pointer-events-none w-full"
                    />
                  </span>
                  <span className="px-1 text-sm leading-tight font-bold whitespace-nowrap">
                    {nameOf(r)}
                  </span>
                </button>
              </li>
            ))}
            <li className="shrink-0">
              <button
                type="button"
                onClick={newRoom}
                className="flex h-full items-center justify-center gap-1.5 rounded-xl border-[1.5px] border-dashed border-foreground/50 px-3 py-2 text-sm font-bold transition-colors hover:border-foreground hover:bg-muted lg:w-full lg:py-5"
              >
                <PlusIcon className="size-4" />
                Add a room
              </button>
            </li>
          </ul>
          {rooms.length > 0 && (
            <button
              type="button"
              onClick={() => setList(true)}
              className="hidden border-t-[1.5px] border-foreground p-4 text-left hover:bg-muted lg:block"
            >
              <span className="block text-xs font-bold text-muted-foreground">
                Whole home
              </span>
              <Price
                value={Math.round(total.value)}
                currency={total.currency}
                className="text-2xl"
              />
            </button>
          )}
        </aside>

        <section
          aria-label="Room"
          className="squared relative min-h-0 overflow-hidden bg-bench"
        >
          {!onFloor.length ? (
            <div className="grid h-full place-items-center p-8 text-center">
              <div>
                <p className="mb-5 text-2xl font-extrabold tracking-tight">
                  An empty floor
                </p>
                <Button size="lg" onClick={newRoom}>
                  <HammerIcon />
                  Furnish a room
                </Button>
              </div>
            </div>
          ) : view !== "drawing" && inputs.length ? (
            <SpaceView
              rooms={inputs}
              mode={view}
              lighting={lighting}
              {...(activeId ? { focus: activeId } : {})}
              selected={
                room && selected ? { roomId: room.id, key: selected } : null
              }
              onSelect={(roomId, key) => {
                if (whole && key && roomId !== activeId) s.setActiveId(roomId)
                select(key)
              }}
              onMove={(roomId, key, x, z) => {
                const r = rooms.find((q) => q.id === roomId)
                if (!r) return

                const next = movePiece(r.composition, key, x, z)
                if (next)
                  setDraft({ id: roomId, composition: next.composition })
              }}
              onMoveEnd={() => {
                if (!draft) return
                const from = rooms.find((r) => r.id === draft.id)?.composition
                const p = draft.composition.placed.find(
                  (q) => q.key === selected
                )
                const settled =
                  from &&
                  p &&
                  movePiece(from, p.key, p.x + p.w / 2, p.z + p.d / 2, {
                    settle: true,
                  })
                if (settled?.ok)
                  s.update(draft.id, { composition: settled.composition })
                setDraft(null)
              }}
              onExitWalk={() => setView("orbit")}
              onRoom={(id) => whole && id && s.setActiveId(id)}
              photo={tab === "photo" ? aim : null}
              handle={space}
            />
          ) : whole ? (
            <PlanDrawing
              rooms={onFloor.map((r) => ({
                id: r.id,
                name: nameOf(r),
                composition: r.composition,
                palette: r.design.palette,
                ...(r.finish ? { finish: r.finish } : {}),
              }))}
              active={activeId}
              onOpen={openRoom}
              className="p-4 pb-32 sm:p-10 sm:pb-36"
            />
          ) : (
            room &&
            live && (
              <div className="absolute inset-0 grid place-items-center p-3 pb-24 sm:p-8 sm:pb-32">
                <Drawing
                  key={`${room.id}-${born.id === room.id ? born.n : 0}`}
                  composition={live}
                  palette={room.design.palette}
                  lighting={room.design.lighting}
                  quarter={room.quarter}
                  {...(room.finish ? { finish: room.finish } : {})}
                  animate={born.falling && born.id === room.id}
                  selected={selected}
                  onSelect={select}
                  onMove={(next, done) => {
                    if (!done) {
                      setDraft({ id: room.id, composition: next })
                      return
                    }
                    setDraft(null)
                    if (next !== room.composition) setComposition(next)
                  }}
                  label={`${nameOf(room)}, drawn to scale`}
                  className="h-full max-h-full w-full"
                />
              </div>
            )
          )}

          {room && !whole && view !== "walk" && tab !== "photo" && (
            <div className="pointer-events-none absolute top-3 left-4 max-w-[60%] sm:top-5 sm:left-6">
              <h1 className="text-[clamp(1.3rem,2.4vw,2.1rem)]">
                {nameOf(room)}
              </h1>
              <p className="num mt-1 text-xs font-bold text-muted-foreground sm:text-sm">
                {room.composition.spec.w} × {room.composition.spec.d} cm
              </p>
            </div>
          )}

          {view !== "walk" && onFloor.length > 0 && (
            <div className="absolute top-3 right-3 flex flex-col items-end gap-2 sm:top-5 sm:right-5">
              <div
                role="group"
                aria-label="Light"
                className="flex rounded-full border-[1.5px] border-foreground bg-background p-0.5"
              >
                {LIGHTING_OPTIONS.map((o) => {
                  const Icon = LIGHT_ICON[o.value]
                  return (
                    <button
                      key={o.value}
                      type="button"
                      aria-label={o.label}
                      title={o.label}
                      aria-pressed={lighting === o.value}
                      onClick={() => setLighting(o.value)}
                      className="grid size-8.5 place-items-center rounded-full transition-colors hover:bg-muted aria-pressed:bg-sun aria-pressed:text-[#111]"
                    >
                      <Icon className="size-4" />
                    </button>
                  )
                })}
              </div>
              {room && view === "drawing" && !whole && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    s.update(
                      room.id,
                      { quarter: ((room.quarter + 1) % 4) as Quarter },
                      false
                    )
                  }
                >
                  <RotateCcwIcon />
                  Turn the room
                </Button>
              )}
            </div>
          )}

          {onFloor.length > 0 && (
            <div className="pointer-events-none absolute inset-x-3 bottom-3 flex flex-col items-center gap-2.5 sm:bottom-5">
              {chosen && chosenProduct && view !== "walk" && !whole && (
                <div className="rise-in pointer-events-auto flex max-w-full items-center gap-0.5 rounded-full border-[1.5px] border-foreground bg-background p-1 max-sm:order-last">
                  <span className="caps max-w-32 truncate pr-2 pl-3 text-xs">
                    {chosenProduct.name}
                  </span>
                  {(
                    [
                      [
                        "Turn",
                        RotateCwIcon,
                        () => actions.onRotate(chosen.key),
                      ],
                      ...(!isFixture(chosen) ||
                      RUN.includes(chosenProduct.category)
                        ? [
                            [
                              "Swap",
                              RefreshCwIcon,
                              () => actions.onSwap(chosenProduct),
                            ] as const,
                          ]
                        : []),
                      ...(chosenProduct.manual
                        ? [
                            [
                              "Build",
                              HammerIcon,
                              () => setBuilding(chosenProduct),
                            ] as const,
                          ]
                        : []),
                      [
                        "Remove",
                        Trash2Icon,
                        () => actions.onRemoveOne(chosen.key),
                      ],
                    ] as const
                  ).map(([label, Icon, run]) => (
                    <button
                      key={label}
                      type="button"
                      aria-label={label}
                      title={label}
                      onClick={run}
                      className="grid size-9 place-items-center rounded-full transition-colors hover:bg-foreground hover:text-background"
                    >
                      <Icon className="size-4" />
                    </button>
                  ))}
                </div>
              )}
              <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-2">
                <div
                  role="group"
                  aria-label="View"
                  className="flex rounded-full border-[1.5px] border-foreground bg-background p-1"
                >
                  {VIEWS.map(({ id, label, icon: Icon }) => (
                    <button
                      key={id}
                      type="button"
                      aria-pressed={view === id}
                      onClick={() => {
                        setView(id)
                        if (id === "walk") setSelected(null)
                        if (id === "drawing" && tab === "photo")
                          openTab("pieces")
                      }}
                      className="flex h-9 items-center gap-1.5 rounded-full px-3.5 text-sm font-bold transition-colors hover:bg-muted aria-pressed:bg-foreground aria-pressed:text-background sm:px-4"
                    >
                      <Icon className="size-4" />
                      {label}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  aria-pressed={whole}
                  onClick={() => {
                    setJoined(whole ? null : { lead: activeId })
                    if (tab === "photo") setTab("pieces")
                    setSelected(null)
                  }}
                  className="flex h-11 items-center gap-1.5 rounded-full border-[1.5px] border-foreground bg-background px-4 text-sm font-bold transition-colors hover:bg-muted aria-pressed:bg-sun aria-pressed:text-[#111]"
                >
                  <LayersIcon className="size-4" />
                  <span className="max-sm:sr-only">Whole floor</span>
                </button>
              </div>
              {edit && room && view !== "walk" && !whole && tab !== "photo" && (
                <AskBar
                  key={room.id}
                  read={() => s.read(room.id)}
                  quarter={room.quarter}
                  onEdit={change}
                  onUndo={() => {
                    setDraft(null)
                    return s.undo() && s.read(room.id)
                  }}
                  className={cn(
                    "pointer-events-auto",
                    chosen && "max-sm:hidden"
                  )}
                />
              )}
            </div>
          )}
        </section>

        <aside
          aria-label="Details"
          className="flex min-h-0 flex-col border-foreground bg-background max-lg:border-t-[1.5px] lg:border-l-[1.5px]"
        >
          {room && edit ? (
            <>
              <div role="tablist" className="flex shrink-0 gap-1 p-3 pb-2">
                {(
                  [
                    ["pieces", "Pieces", room.design.items.length],
                    ["room", "Room", null],
                    ["photo", "Photo", room.photos.length || null],
                  ] as const
                ).map(([id, label, n]) => (
                  <button
                    key={id}
                    type="button"
                    role="tab"
                    aria-selected={tab === id}
                    onClick={() => openTab(id)}
                    className="flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-sm font-bold transition-colors hover:bg-muted aria-selected:bg-foreground aria-selected:text-background"
                  >
                    {label}
                    {n !== null && <span className="num opacity-60">{n}</span>}
                  </button>
                ))}
              </div>
              {tab === "pieces" && (
                <PiecesPanel
                  room={room}
                  selected={selected}
                  local={local}
                  actions={actions}
                />
              )}
              {tab === "room" && (
                <RoomPanel
                  edit={edit}
                  onEdit={change}
                  onRedo={() => {
                    setError(null)
                    setWizard({ replace: room.id, draft: room.answers })
                  }}
                  onRemove={() => {
                    s.removeRoom(room.id)
                    setSelected(null)
                  }}
                />
              )}
              {tab === "photo" && (
                <PhotoPanel
                  shots={room.photos}
                  pending={room.id in shooting}
                  started={shooting[room.id] ?? 0}
                  error={photoError?.room === room.id ? photoError.text : null}
                  model={model}
                  onModel={setModel}
                  onShoot={() => void shoot()}
                  angle={view === "orbit" && aim.at ? aim.angle : null}
                  onAngle={pose}
                />
              )}
            </>
          ) : (
            <p className="grid flex-1 place-items-center p-8 text-center text-sm font-bold text-muted-foreground">
              Pick a room to see its pieces
            </p>
          )}
        </aside>
      </div>

      {wizard && (
        <Wizard
          key={wizard.replace ?? "new"}
          {...(wizard.draft ? { initial: wizard.draft } : {})}
          engine={engine}
          onEngine={setEngine}
          onDone={(a) => void generate(a)}
          {...(rooms.length ? { onClose: () => setWizard(null) } : {})}
          busy={busy}
          error={error}
        />
      )}
      {room && (
        <CatalogDialog
          room={room.answers.room}
          size={{ w: room.composition.spec.w, d: room.composition.spec.d }}
          swap={catalog?.swap ?? null}
          open={Boolean(catalog)}
          onOpenChange={(v) => !v && setCatalog(null)}
          onPick={pick}
        />
      )}
      <ShoppingList
        rooms={rooms}
        nameOf={nameOf}
        local={local}
        country={country}
        onCountry={pickCountry}
        open={list}
        onOpenChange={setList}
      />
      {building && (
        <ManualView
          key={building.id}
          product={building}
          onClose={() => setBuilding(null)}
        />
      )}
    </div>
  )
}
