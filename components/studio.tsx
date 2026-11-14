"use client"

import * as React from "react"
import Link from "next/link"
import {
  ArrowLeftIcon,
  CloudIcon,
  HammerIcon,
  HouseIcon,
  LayersIcon,
  Link2Icon,
  Loader2Icon,
  Maximize2Icon,
  MicIcon,
  MoveIcon,
  PencilIcon,
  PlusIcon,
  RefreshCwIcon,
  RotateCcwIcon,
  RotateCwIcon,
  Share2Icon,
  Trash2Icon,
} from "lucide-react"
import { toast } from "sonner"

import { saveHome, setCountry, shareHome } from "@/app/actions"
import { RoomAssembly } from "@/components/assembly/room-assembly"
import { CountryPicker } from "@/components/country-picker"
import {
  EnginePicker,
  engineModel,
  engineName,
  type EngineState,
} from "@/components/engine-picker"
import { PhotoPanel, type PhotoResult } from "@/components/photo-panel"
import { ProductCard } from "@/components/product-card"
import { RoomScene, type Move } from "@/components/room-scene"
import { SiteHeader, type HeaderUser } from "@/components/site-header"
import { useSpriteReady } from "@/components/sprite-sheet"
import { VoiceStudio } from "@/components/voice-studio"
import { Wizard, type Draft } from "@/components/wizard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Input } from "@/components/ui/input"
import { Skeleton } from "@/components/ui/skeleton"
import { Switch } from "@/components/ui/switch"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { useLocalized } from "@/hooks/use-localized"
import { PRODUCTS, registerProducts } from "@/lib/catalog"
import { countryOf, formatMoney } from "@/lib/countries"
import {
  composeDesign,
  homeTotal,
  newHome,
  nextFloorName,
  roomName,
  roomTotal,
  roomsOnFloor,
  uid,
} from "@/lib/home"
import stats from "@/lib/ikea-stats.json"
import {
  composeRoom,
  layoutDiff,
  rotatedPlaced,
  withPiece,
  type Composition,
} from "@/lib/layout"
import {
  DECISION_MODELS,
  EMBEDDING_MODELS,
  INSTANT_MODELS,
  LIGHTING_OPTIONS,
  PALETTES,
  TEXT_MODELS,
  lightingLabel,
  roomLabel,
} from "@/lib/options"
import { loadProductSprites } from "@/lib/product-sprites"
import type {
  Answers,
  Design,
  Home,
  Lighting,
  RoomDesign,
  RoomType,
} from "@/lib/types"
import { cn } from "@/lib/utils"
import type { RoomEdit } from "@/lib/voice"

interface RoomState extends RoomDesign {
  composition: Composition
  original: Composition
  photos: PhotoResult[]
}

type View = { kind: "brief" } | { kind: "room"; id: string } | { kind: "home" }

const PREVIEW_PICKS: Record<RoomType, string[]> = {
  living: [
    "loungeSofa",
    "tableCoffee",
    "rugRectangle",
    "lampRoundFloor",
    "bookcaseOpen",
    "pottedPlant",
  ],
  bedroom: [
    "bedDouble",
    "cabinetBedDrawer",
    "lampRoundTable",
    "bookcaseClosedDoors",
    "rugRounded",
    "pottedPlant",
  ],
  kitchen: [
    "kitchenFridge",
    "kitchenStoveElectric",
    "kitchenSink",
    "tableRound",
    "chairCushion",
    "lampSquareCeiling",
  ],
  bathroom: [
    "bathtub",
    "bathroomCabinetDrawer",
    "toilet",
    "bathroomMirror",
    "rugDoormat",
    "pottedPlant",
  ],
  dining: [
    "tableCrossCloth",
    "chairCushion",
    "lampSquareCeiling",
    "rugRectangle",
    "bookcaseClosedDoors",
    "pottedPlant",
  ],
  office: [
    "desk",
    "chairDesk",
    "computerScreen",
    "bookcaseOpen",
    "lampRoundFloor",
    "pottedPlant",
  ],
  kids: [
    "bedBunk",
    "bookcaseOpenLow",
    "rugRound",
    "bear",
    "lampRoundTable",
    "cabinetBedDrawer",
  ],
  nursery: [
    "bedSingle",
    "loungeChair",
    "rugRounded",
    "bookcaseOpenLow",
    "lampRoundFloor",
    "bear",
  ],
  entryway: [
    "benchCushion",
    "coatRackStanding",
    "rugDoormat",
    "bathroomMirror",
    "pottedPlant",
    "lampWall",
  ],
  laundry: [
    "washerDryerStacked",
    "washer",
    "bathroomCabinet",
    "trashcan",
    "bookcaseOpenLow",
    "rugDoormat",
  ],
  studio: [
    "bedDouble",
    "loungeSofa",
    "tableCoffee",
    "desk",
    "chairDesk",
    "rugRectangle",
  ],
  closet: [
    "bookcaseClosedWide",
    "bookcaseClosedDoors",
    "benchCushionLow",
    "bathroomMirror",
    "rugRound",
    "lampSquareCeiling",
  ],
  balcony: [
    "loungeChairRelax",
    "tableRound",
    "chairCushion",
    "pottedPlant",
    "plantSmall2",
    "lampRoundFloor",
  ],
  garden: [
    "loungeSofa",
    "tableCoffee",
    "loungeChairRelax",
    "tableRound",
    "chairCushion",
    "pottedPlant",
  ],
}

const LIGHT_SHORT: Record<Lighting, string> = {
  daylight: "Day",
  golden: "Golden",
  evening: "Evening",
  night: "Night",
}

const modelLabel = (id: string) =>
  [
    ...INSTANT_MODELS,
    ...TEXT_MODELS,
    ...EMBEDDING_MODELS,
    ...DECISION_MODELS,
  ].find((m) => m.id === id)?.label ?? id

function hydrate(room: RoomDesign): RoomState {
  registerProducts(room.design.products ?? [])
  return { ...room, ...composeDesign(room), photos: [] }
}

export function Studio({
  initialHome,
  user,
  country: initialCountry,
}: {
  initialHome: Home | null
  user: HeaderUser | null
  country: string
}) {
  const spriteReady = useSpriteReady()
  const [engine, setEngine] = React.useState<EngineState>({
    mode: "instant",
    instantModel: INSTANT_MODELS[0].id,
    textModel: TEXT_MODELS[0].id,
    embeddingModel: EMBEDDING_MODELS[0].id,
    decisionModel: DECISION_MODELS[0].id,
  })
  const [home, setHome] = React.useState<Home>(
    () => initialHome ?? newHome(initialCountry)
  )
  const [rooms, setRooms] = React.useState<RoomState[]>(() =>
    (initialHome?.data.rooms ?? []).map(hydrate)
  )
  const [floorId, setFloorId] = React.useState(home.data.floors[0].id)
  const [view, setView] = React.useState<View>(
    rooms.length ? { kind: "home" } : { kind: "brief" }
  )
  const [step, setStep] = React.useState(0)
  const [draft, setDraft] = React.useState<Draft>({})
  const [busy, setBusy] = React.useState(false)
  const [saveState, setSaveState] = React.useState<
    "idle" | "saving" | "saved" | "error"
  >("idle")
  const [saveAttempt, retrySave] = React.useReducer((n: number) => n + 1, 0)
  const [spritesReady, setSpritesReady] = React.useState(!initialHome)

  React.useEffect(() => {
    if (spritesReady) return
    loadProductSprites(rooms.flatMap((r) => r.design.products ?? [])).finally(
      () => setSpritesReady(true)
    )
  }, [rooms, spritesReady])

  const activeRoom =
    view.kind === "room" ? (rooms.find((r) => r.id === view.id) ?? null) : null

  const serialize = React.useCallback(
    (h: Home, rs: RoomState[]): Home => ({
      ...h,
      data: {
        floors: h.data.floors,
        rooms: rs.map(
          ({
            id,
            floorId,
            answers,
            design,
            createdAt,
            original,
            composition,
            finish,
          }) => ({
            id,
            floorId,
            answers,
            design: { ...design, products: undefined },
            layout: layoutDiff(original, composition),
            finish,
            createdAt,
          })
        ),
      },
    }),
    []
  )

  const dirty = React.useRef(false)
  const persisted = React.useRef(Boolean(initialHome))
  const saveTimer = React.useRef<ReturnType<typeof setTimeout> | null>(null)
  React.useEffect(() => {
    if (!user) return
    if (!rooms.length && !persisted.current) return
    if (!dirty.current) {
      dirty.current = true
      if (initialHome) return
    }
    setSaveState("saving")
    if (saveTimer.current) clearTimeout(saveTimer.current)
    saveTimer.current = setTimeout(
      async () => {
        const res = await saveHome(serialize(home, rooms)).catch(
          (e: unknown) =>
            ({
              ok: false,
              error:
                e instanceof Error && e.message
                  ? `Could not save: ${e.message}`
                  : "Could not save your home. Check your connection and retry.",
            }) as const
        )
        if (res.ok) {
          persisted.current = true
          setSaveState("saved")
          setHome((h) =>
            h.slug === res.home.slug && h.public === res.home.public
              ? h
              : { ...h, slug: res.home.slug, public: res.home.public }
          )
          if (!window.location.search.includes(res.home.id))
            window.history.replaceState(null, "", `/studio?home=${res.home.id}`)
        } else {
          setSaveState("error")
          toast.error(res.error, {
            id: "autosave",
            action: { label: "Retry", onClick: retrySave },
          })
        }
      },
      saveAttempt ? 0 : 1200
    )
    return () => {
      if (saveTimer.current) clearTimeout(saveTimer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [home.title, home.country, home.data.floors, rooms, saveAttempt])

  const onDraft = (next: Draft) => {
    if (next.room !== draft.room) next = { ...next, focus: undefined }
    setDraft(next)
  }

  const updateRoom = (id: string, patch: Partial<RoomState>) =>
    setRooms((prev) => prev.map((r) => (r.id === id ? { ...r, ...patch } : r)))

  async function compose(answers: Answers, replaceId?: string) {
    setBusy(true)
    const model = engineModel(engine)
    const pending = toast.loading(`Composing with ${modelLabel(model)}…`)
    try {
      const res = await fetch("/api/design", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ mode: engine.mode, model, answers }),
      })
      const data = await res.json()
      if (!res.ok) throw new Error(data.error ?? "Could not compose the room")
      const design = data as Design
      const products = design.products ?? []
      registerProducts(products)
      await loadProductSprites(products)
      const composition = composeRoom(answers.room, design.items)
      const room: RoomState = {
        id: replaceId ?? uid(),
        floorId: replaceId
          ? (rooms.find((r) => r.id === replaceId)?.floorId ?? floorId)
          : floorId,
        answers,
        design,
        createdAt: new Date().toISOString(),
        composition,
        original: composition,
        photos: [],
      }
      setRooms((prev) =>
        replaceId
          ? prev.map((r) => (r.id === replaceId ? room : r))
          : [...prev, room]
      )
      setView({ kind: "room", id: room.id })
      toast.success(
        `${design.items.length} pieces picked in ${(design.engine.ms / 1000).toFixed(1)}s`,
        { id: pending }
      )
    } catch (e) {
      toast.error(
        e instanceof Error ? e.message : "Could not compose the room",
        { id: pending }
      )
    } finally {
      setBusy(false)
    }
  }

  const submit = () => {
    const a = draft
    if (
      !a.room ||
      !a.style ||
      !a.palette ||
      !a.lighting ||
      !a.focus ||
      !a.budget
    )
      return
    compose({
      room: a.room,
      style: a.style,
      palette: a.palette,
      lighting: a.lighting,
      focus: a.focus,
      budget: a.budget,
      notes: a.notes?.trim() || undefined,
    })
  }

  const addFloor = () => {
    const floor = { id: uid(), name: nextFloorName(home.data.floors) }
    setHome((h) => ({
      ...h,
      data: { ...h.data, floors: [...h.data.floors, floor] },
    }))
    setFloorId(floor.id)
    setView({ kind: "brief" })
    setStep(0)
  }

  const removeRoom = (id: string) => {
    setRooms((prev) => prev.filter((r) => r.id !== id))
    setView({ kind: "home" })
  }

  const changeCountry = (code: string) => {
    setHome((h) => ({ ...h, country: code }))
    void setCountry(code)
  }

  const data = { floors: home.data.floors, rooms }

  return (
    <div className="paper min-h-svh">
      <SiteHeader user={user}>
        <CountryPicker value={home.country} onChange={changeCountry} />
        <EnginePicker value={engine} onChange={setEngine} />
      </SiteHeader>

      <main className="mx-auto grid max-w-[92rem] gap-8 px-4 py-8 sm:px-8 sm:py-10 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <HomePanel
          home={home}
          rooms={rooms}
          floorId={floorId}
          view={view}
          saveState={saveState}
          onRetrySave={retrySave}
          signedIn={Boolean(user)}
          onTitle={(title) => setHome((h) => ({ ...h, title }))}
          onFloor={(id) => {
            setFloorId(id)
            if (view.kind !== "brief") setView({ kind: "brief" })
          }}
          onAddFloor={addFloor}
          onAddRoom={(id) => {
            setFloorId(id)
            setView({ kind: "brief" })
            setStep(0)
            setDraft({})
          }}
          onOpenRoom={(id) => setView({ kind: "room", id })}
          onOverview={() => setView({ kind: "home" })}
          onShare={async (value) => {
            const res = await shareHome(home.id, value)
            if (!res.ok) return toast.error(res.error)
            setHome((h) => ({
              ...h,
              public: res.home.public,
              slug: res.home.slug,
            }))
            if (value) {
              const url = `${window.location.origin}/h/${res.home.slug}`
              await navigator.clipboard?.writeText(url).catch(() => {})
              toast.success("Public link copied", { description: url })
            } else toast.success("Home is private again")
          }}
        />

        <div className="min-w-0">
          {view.kind === "brief" && (
            <div className="grid items-start gap-10 xl:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
              <div className="flex flex-col gap-6">
                <p className="font-mono text-[11px] tracking-wider text-muted-foreground uppercase">
                  Adding a room to{" "}
                  <span className="text-foreground">
                    {home.data.floors.find((f) => f.id === floorId)?.name}
                  </span>
                  {rooms.length > 0 && (
                    <>
                      {" "}
                      ·{" "}
                      <button
                        type="button"
                        className="underline underline-offset-4 hover:text-foreground"
                        onClick={() => setView({ kind: "home" })}
                      >
                        back to the home
                      </button>
                    </>
                  )}
                </p>
                <Wizard
                  step={step}
                  draft={draft}
                  onDraft={onDraft}
                  onStep={setStep}
                  onSubmit={submit}
                  busy={busy}
                />
              </div>
              <LivePreview draft={draft} ready={spriteReady} busy={busy} />
            </div>
          )}
          {view.kind === "home" && (
            <HomeOverview
              home={home}
              rooms={rooms}
              ready={spriteReady && spritesReady}
              onOpenRoom={(id) => setView({ kind: "room", id })}
              onAddRoom={(id) => {
                setFloorId(id)
                setView({ kind: "brief" })
                setStep(0)
                setDraft({})
              }}
              onAddFloor={addFloor}
            />
          )}
          {view.kind === "room" && activeRoom && (
            <Result
              key={activeRoom.id}
              room={activeRoom}
              name={roomName(activeRoom, rooms)}
              country={home.country}
              busy={busy}
              ready={spriteReady && spritesReady}
              engineLabel={modelLabel(engineModel(engine))}
              onBack={() => setView({ kind: "home" })}
              onRegenerate={() => compose(activeRoom.answers, activeRoom.id)}
              onEdit={() => {
                setDraft(activeRoom.answers)
                setFloorId(activeRoom.floorId)
                setStep(4)
                setView({ kind: "brief" })
              }}
              onDelete={() => removeRoom(activeRoom.id)}
              onChange={(patch) => updateRoom(activeRoom.id, patch)}
              onPhoto={(photo) =>
                updateRoom(activeRoom.id, {
                  photos: [photo, ...activeRoom.photos],
                })
              }
            />
          )}
        </div>
      </main>

      <footer className="mx-auto max-w-[92rem] px-4 pb-10 font-mono text-[10px] tracking-wider text-muted-foreground uppercase sm:px-8">
        {stats.products.toLocaleString("en-US")} IKEA products in{" "}
        {stats.categories} categories · each rendered to its own isometric SVG
        from Kenney (CC0) models at real size and colour · prices and links for{" "}
        {countryOf(home.country).label} · models via LLM Gateway · total so far{" "}
        {formatMoney(homeTotal(data), "USD")}
      </footer>
    </div>
  )
}

function HomePanel({
  home,
  rooms,
  floorId,
  view,
  saveState,
  onRetrySave,
  signedIn,
  onTitle,
  onFloor,
  onAddFloor,
  onAddRoom,
  onOpenRoom,
  onOverview,
  onShare,
}: {
  home: Home
  rooms: RoomState[]
  floorId: string
  view: View
  saveState: "idle" | "saving" | "saved" | "error"
  onRetrySave: () => void
  signedIn: boolean
  onTitle: (t: string) => void
  onFloor: (id: string) => void
  onAddFloor: () => void
  onAddRoom: (floorId: string) => void
  onOpenRoom: (id: string) => void
  onOverview: () => void
  onShare: (value: boolean) => void
}) {
  const [editing, setEditing] = React.useState(false)
  const data = { floors: home.data.floors, rooms }
  return (
    <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
      <Card className="gap-3 p-4">
        <div className="flex items-center justify-between gap-2">
          <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            Your home
          </span>
          <span className="flex items-center gap-1 font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            {saveState === "saving" && (
              <>
                <Loader2Icon className="size-3 animate-spin" /> Saving
              </>
            )}
            {saveState === "saved" && (
              <>
                <CloudIcon className="size-3" /> Saved
              </>
            )}
            {saveState === "error" && (
              <button
                type="button"
                onClick={onRetrySave}
                className="text-destructive underline underline-offset-2"
              >
                Not saved · retry
              </button>
            )}
            {saveState === "idle" && !signedIn && rooms.length > 0 && (
              <Link href="/signup" className="underline underline-offset-2">
                Sign up to save
              </Link>
            )}
          </span>
        </div>
        {editing ? (
          <Input
            autoFocus
            defaultValue={home.title}
            aria-label="Home name"
            onBlur={(e) => {
              onTitle(e.target.value.trim() || "My home")
              setEditing(false)
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter") (e.target as HTMLInputElement).blur()
              if (e.key === "Escape") setEditing(false)
            }}
          />
        ) : (
          <button
            type="button"
            onClick={() => setEditing(true)}
            className="group flex items-center gap-2 text-left"
            title="Rename"
          >
            <span className="font-heading text-2xl leading-none">
              {home.title}
            </span>
            <PencilIcon className="size-3.5 text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100" />
          </button>
        )}
        <button
          type="button"
          onClick={onOverview}
          className={cn(
            "flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm transition-colors hover:bg-accent",
            view.kind === "home" && "bg-accent"
          )}
        >
          <HouseIcon className="size-4" />
          Whole home
          <span className="ml-auto font-mono text-[10px] text-muted-foreground">
            {rooms.length} {rooms.length === 1 ? "room" : "rooms"}
          </span>
        </button>
        <div className="flex flex-col gap-3">
          {home.data.floors.map((floor) => {
            const list = roomsOnFloor(data, floor.id) as RoomState[]
            return (
              <div key={floor.id} className="flex flex-col gap-1">
                <button
                  type="button"
                  onClick={() => onFloor(floor.id)}
                  className={cn(
                    "flex items-center gap-2 px-2 font-mono text-[10px] tracking-wider uppercase transition-colors",
                    floor.id === floorId && view.kind === "brief"
                      ? "text-foreground"
                      : "text-muted-foreground hover:text-foreground"
                  )}
                >
                  <LayersIcon className="size-3" />
                  {floor.name}
                </button>
                {list.map((r) => (
                  <button
                    key={r.id}
                    type="button"
                    onClick={() => onOpenRoom(r.id)}
                    className={cn(
                      "flex items-center gap-2 rounded-lg px-2 py-1.5 text-left text-sm transition-colors hover:bg-accent",
                      view.kind === "room" && view.id === r.id && "bg-accent"
                    )}
                  >
                    <span
                      className="size-2.5 shrink-0 rounded-full ring-1 ring-foreground/15"
                      style={{ background: r.design.palette.fabric }}
                    />
                    <span className="truncate">{roomName(r, rooms)}</span>
                    <span className="ml-auto font-mono text-[10px] text-muted-foreground">
                      {r.design.items.length}
                    </span>
                  </button>
                ))}
                <Button
                  variant="ghost"
                  size="xs"
                  className="justify-start text-muted-foreground"
                  onClick={() => onAddRoom(floor.id)}
                >
                  <PlusIcon data-icon="inline-start" />
                  Add room
                </Button>
              </div>
            )
          })}
          <Button
            variant="outline"
            size="sm"
            className="justify-start"
            onClick={onAddFloor}
          >
            <PlusIcon data-icon="inline-start" />
            Add floor
          </Button>
        </div>
      </Card>
      {rooms.length > 0 && signedIn && (
        <Card className="gap-3 p-4">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="share-toggle"
              className="flex items-center gap-2 text-sm"
            >
              <Share2Icon className="size-4" />
              Share publicly
            </label>
            <Switch
              id="share-toggle"
              checked={home.public}
              disabled={!home.slug}
              onCheckedChange={onShare}
            />
          </div>
          {home.public && home.slug && (
            <Button
              asChild
              variant="outline"
              size="sm"
              className="justify-start"
            >
              <Link href={`/h/${home.slug}`} target="_blank">
                <Link2Icon data-icon="inline-start" />
                <span className="truncate">/h/{home.slug}</span>
              </Link>
            </Button>
          )}
          <p className="text-xs text-muted-foreground">
            {home.public
              ? "Anyone with the link can view this home. The link preview shows your rooms."
              : "Only you can see this home."}
          </p>
        </Card>
      )}
    </aside>
  )
}

function LivePreview({
  draft,
  ready,
  busy,
}: {
  draft: Draft
  ready: boolean
  busy: boolean
}) {
  const room = draft.room ?? "living"
  const palette = PALETTES[draft.palette ?? "oat"].colors
  const lighting = draft.lighting ?? "daylight"
  const composition = React.useMemo(
    () =>
      composeRoom(
        room,
        PREVIEW_PICKS[room].map((productId) => ({ productId, reason: "" }))
      ),
    [room]
  )
  return (
    <aside className="flex flex-col gap-4 xl:sticky xl:top-24">
      <Card className="relative overflow-hidden p-0">
        <div className="flex items-center justify-between px-4 pt-4">
          <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            Live preview
          </span>
          <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            {roomLabel(room)} · {lightingLabel(lighting)}
          </span>
        </div>
        {ready ? (
          <RoomScene
            key={room}
            composition={composition}
            palette={palette}
            lighting={lighting}
            showMarkers={false}
            className="aspect-[4/3] w-full"
          />
        ) : (
          <Skeleton className="m-4 aspect-[4/3]" />
        )}
        {busy && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/50 backdrop-blur-[2px]">
            <span className="flex items-center gap-2 rounded-full bg-card px-4 py-2 text-sm shadow-sm ring-1 ring-foreground/10">
              <Loader2Icon className="size-4 animate-spin" />
              Picking furniture…
            </span>
          </div>
        )}
      </Card>
    </aside>
  )
}

function HomeOverview({
  home,
  rooms,
  ready,
  onOpenRoom,
  onAddRoom,
  onAddFloor,
}: {
  home: Home
  rooms: RoomState[]
  ready: boolean
  onOpenRoom: (id: string) => void
  onAddRoom: (floorId: string) => void
  onAddFloor: () => void
}) {
  const data = { floors: home.data.floors, rooms }
  return (
    <div className="flex flex-col gap-10">
      <div className="rise-in flex flex-col gap-3">
        <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
          {home.data.floors.length}{" "}
          {home.data.floors.length === 1 ? "floor" : "floors"} · {rooms.length}{" "}
          {rooms.length === 1 ? "room" : "rooms"} ·{" "}
          {rooms.reduce((s, r) => s + r.design.items.length, 0)} pieces
        </p>
        <h1 className="font-heading text-5xl leading-[0.95] text-balance sm:text-7xl">
          {home.title}
        </h1>
        <p className="max-w-2xl text-pretty text-muted-foreground">
          Every room composed from real IKEA pieces. Open a room to drag, rotate
          and re-pick, or add the next one.
        </p>
      </div>
      {home.data.floors.map((floor) => {
        const list = roomsOnFloor(data, floor.id) as RoomState[]
        return (
          <section key={floor.id} className="flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <LayersIcon className="size-4 text-muted-foreground" />
              <h2 className="font-heading text-3xl">{floor.name}</h2>
              <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
                {list.length} {list.length === 1 ? "room" : "rooms"}
              </span>
              <Button
                variant="outline"
                size="sm"
                className="ml-auto"
                onClick={() => onAddRoom(floor.id)}
              >
                <PlusIcon data-icon="inline-start" />
                Add room
              </Button>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 2xl:grid-cols-3">
              {list.map((r, i) => (
                <button
                  key={r.id}
                  type="button"
                  onClick={() => onOpenRoom(r.id)}
                  className="rise-in text-left"
                  style={{ animationDelay: `${i * 70}ms` }}
                >
                  <Card className="group gap-0 overflow-hidden p-0 transition-shadow hover:shadow-lg">
                    {ready ? (
                      <RoomScene
                        composition={r.composition}
                        palette={r.design.palette}
                        lighting={r.design.lighting}
                        finish={r.finish}
                        showMarkers={false}
                        animate={false}
                        className="aspect-[5/4] w-full"
                      />
                    ) : (
                      <Skeleton className="aspect-[5/4] w-full" />
                    )}
                    <div className="flex items-center gap-3 border-t px-4 py-3">
                      <div className="min-w-0">
                        <p className="truncate font-heading text-xl leading-none">
                          {roomName(r, rooms)}
                        </p>
                        <p className="truncate text-xs text-muted-foreground">
                          {r.design.title}
                        </p>
                      </div>
                      <span className="ml-auto font-mono text-xs text-muted-foreground">
                        {formatMoney(roomTotal(r), "USD")}
                      </span>
                    </div>
                  </Card>
                </button>
              ))}
              {!list.length && (
                <button
                  type="button"
                  onClick={() => onAddRoom(floor.id)}
                  className="flex aspect-[5/4] items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground transition-colors hover:bg-accent/40"
                >
                  <PlusIcon className="mr-2 size-4" />
                  First room on this floor
                </button>
              )}
            </div>
          </section>
        )
      })}
      <Button variant="outline" className="self-start" onClick={onAddFloor}>
        <PlusIcon data-icon="inline-start" />
        Add a floor, balcony or garden
      </Button>
    </div>
  )
}

function Result({
  room,
  name,
  country,
  busy,
  ready,
  engineLabel,
  onBack,
  onRegenerate,
  onEdit,
  onDelete,
  onChange: onPatch,
  onPhoto,
}: {
  room: RoomState
  name: string
  country: string
  busy: boolean
  ready: boolean
  engineLabel: string
  onBack: () => void
  onRegenerate: () => void
  onEdit: () => void
  onDelete: () => void
  onChange: (patch: Partial<RoomEdit>) => void
  onPhoto: (photo: PhotoResult) => void
}) {
  const { design, answers, composition } = room
  const { lighting } = design
  const onLayout = (next: Composition) => onPatch({ composition: next })
  const [hovered, setHovered] = React.useState<string | null>(null)
  const [assemble, setAssemble] = React.useState<string | null>(null)
  const [voice, setVoice] = React.useState(false)
  const openVoice = (full: boolean) => {
    if (full)
      void document.documentElement.requestFullscreen?.().catch(() => {})
    setVoice(true)
  }
  const sceneRef = React.useRef<SVGSVGElement>(null)

  const picks = design.items.filter((i) => PRODUCTS.has(i.productId))
  const { get: local, retry: retryLocal } = useLocalized(
    country,
    picks.map((p) => p.productId)
  )
  const numbering = React.useMemo(
    () => new Map(picks.map((p, i) => [p.productId, i + 1])),
    [picks]
  )
  const half = Math.ceil(picks.length / 2)
  const total = picks.reduce((s, p) => s + PRODUCTS.get(p.productId)!.price, 0)
  const market = countryOf(country)
  const localTotal = picks.reduce<{
    sum: number
    currency?: string
    complete: boolean
  }>(
    (acc, p) => {
      const l = local(p.productId)
      if (l?.available && l.price != null)
        return {
          sum: acc.sum + l.price,
          currency: l.currency,
          complete: acc.complete,
        }
      return { ...acc, complete: false }
    },
    { sum: 0, complete: true }
  )

  const edited = composition !== room.original
  const move = (moves: Move[]) => {
    const byKey = new Map(moves.map((m) => [m.key, m]))
    onLayout({
      ...composition,
      placed: composition.placed.map((p) => {
        const m = byKey.get(p.key)
        return m ? { ...p, x: m.x, y: m.y, z: m.z } : p
      }),
    })
  }
  const rotate = (key: string) => {
    const item = composition.placed.find((p) => p.key === key)
    if (!item) return
    const next = rotatedPlaced(item, composition.spec)
    if (!next) return toast.message("This piece only has one orientation")
    onLayout(withPiece(composition, key, next))
  }

  const select = (id: string) =>
    document
      .getElementById(`product-${id}`)
      ?.scrollIntoView({ behavior: "smooth", block: "center" })

  const cards = (list: typeof picks, offset: number) =>
    list.map((pick, i) => (
      <ProductCard
        key={pick.productId}
        product={PRODUCTS.get(pick.productId)!}
        pick={pick}
        index={offset + i + 1}
        active={hovered === pick.productId}
        inScene={!composition.missing.includes(pick.productId)}
        palette={design.palette}
        onHover={setHovered}
        country={country}
        local={local(pick.productId)}
        onRetry={retryLocal}
        onAssemble={() => setAssemble(pick.productId)}
        style={{ animationDelay: `${(offset + i) * 70 + 200}ms` }}
      />
    ))

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onBack}>
            <ArrowLeftIcon data-icon="inline-start" />
            Whole home
          </Button>
          <div className="ml-auto flex flex-wrap gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={onDelete}
              className="text-muted-foreground"
            >
              <Trash2Icon data-icon="inline-start" />
              Remove room
            </Button>
            <Button variant="outline" size="sm" onClick={() => setAssemble("")}>
              <HammerIcon data-icon="inline-start" />
              Assembly guide
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => openVoice(false)}
              disabled={!ready}
            >
              <MicIcon data-icon="inline-start" />
              Talk to the room
            </Button>
            <Button variant="outline" size="sm" onClick={onEdit}>
              <PencilIcon data-icon="inline-start" />
              Edit answers
            </Button>
            <Button size="sm" onClick={onRegenerate} disabled={busy}>
              {busy ? (
                <Loader2Icon
                  data-icon="inline-start"
                  className="animate-spin"
                />
              ) : (
                <RefreshCwIcon data-icon="inline-start" />
              )}
              Regenerate with {engineLabel}
            </Button>
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="rise-in flex flex-col gap-3">
            <p className="font-mono text-xs tracking-wider text-muted-foreground uppercase">
              {name} · {answers.style} · {PALETTES[answers.palette]?.label}
            </p>
            <h1 className="font-heading text-5xl leading-[0.95] text-balance sm:text-7xl">
              {design.title}
            </h1>
            <p className="max-w-2xl text-pretty text-muted-foreground">
              {design.summary}
            </p>
          </div>
          <div className="flex flex-wrap gap-2 lg:justify-end">
            <Badge variant="secondary">{engineName(design.engine.mode)}</Badge>
            {design.engine.guides && (
              <Badge variant="outline" title={design.engine.guides.join(", ")}>
                {design.engine.guides.length} guides read
              </Badge>
            )}
            <Badge variant="outline">{modelLabel(design.engine.model)}</Badge>
            <Badge variant="outline">
              {(design.engine.ms / 1000).toFixed(1)}s
            </Badge>
            <Badge variant="outline">
              {localTotal.complete && localTotal.currency
                ? `${formatMoney(localTotal.sum, localTotal.currency)} at IKEA ${market.label}`
                : `${formatMoney(total, "USD")} total`}
            </Badge>
          </div>
        </div>
      </div>

      <Tabs defaultValue="scene" className="gap-6">
        <TabsList>
          <TabsTrigger value="scene">Sprite composition</TabsTrigger>
          <TabsTrigger value="photo">AI photo render</TabsTrigger>
        </TabsList>

        <TabsContent
          value="scene"
          forceMount
          className="data-[state=inactive]:hidden"
        >
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)_minmax(0,1fr)] lg:items-start">
            <div className="order-2 flex flex-col gap-4 lg:order-1">
              {cards(picks.slice(0, half), 0)}
            </div>
            <div className="order-1 flex flex-col gap-3 lg:sticky lg:top-24 lg:order-2">
              <Card className="relative overflow-hidden p-0">
                {ready ? (
                  <RoomScene
                    ref={sceneRef}
                    composition={composition}
                    palette={design.palette}
                    lighting={lighting}
                    numbering={numbering}
                    activeId={hovered}
                    onHover={setHovered}
                    onSelect={select}
                    onMove={move}
                    onRotate={rotate}
                    finish={room.finish}
                    className="aspect-[5/4] w-full"
                  />
                ) : (
                  <Skeleton className="aspect-[5/4] w-full" />
                )}
                <Button
                  variant="outline"
                  size="icon-sm"
                  className="absolute top-3 right-3"
                  aria-label="Open full screen"
                  title="Full screen"
                  onClick={() => openVoice(true)}
                  disabled={!ready}
                >
                  <Maximize2Icon />
                </Button>
              </Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5">
                    <MoveIcon className="size-3.5" />
                    Drag to move
                  </span>
                  <span className="flex items-center gap-1.5">
                    <RotateCwIcon className="size-3.5" />
                    Hover + R to rotate
                  </span>
                  {edited && (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => onLayout(room.original)}
                    >
                      <RotateCcwIcon data-icon="inline-start" />
                      Reset layout
                    </Button>
                  )}
                </div>
                <div className="flex items-center gap-1.5" title="Palette">
                  {Object.entries(design.palette).map(([k, c]) => (
                    <span
                      key={k}
                      title={`${k} ${c}`}
                      className="size-5 rounded-full ring-1 ring-foreground/15"
                      style={{ background: c }}
                    />
                  ))}
                </div>
                <ToggleGroup
                  type="single"
                  size="sm"
                  variant="outline"
                  spacing={0}
                  value={lighting}
                  onValueChange={(v) =>
                    v &&
                    onPatch({ design: { ...design, lighting: v as Lighting } })
                  }
                >
                  {LIGHTING_OPTIONS.map((l) => (
                    <ToggleGroupItem key={l.value} value={l.value}>
                      {LIGHT_SHORT[l.value]}
                    </ToggleGroupItem>
                  ))}
                </ToggleGroup>
              </div>
            </div>
            <div className="order-3 flex flex-col gap-4">
              {cards(picks.slice(half), half)}
            </div>
          </div>
        </TabsContent>

        <TabsContent value="photo">
          <PhotoPanel
            answers={answers}
            design={design}
            finish={room.finish}
            sceneRef={sceneRef}
            results={room.photos}
            onResult={onPhoto}
          />
        </TabsContent>
      </Tabs>
      {assemble !== null && (
        <RoomAssembly
          open
          onOpenChange={(open) => !open && setAssemble(null)}
          products={picks.map((p) => PRODUCTS.get(p.productId)!)}
          roomName={name}
          palette={design.palette}
          initialProductId={assemble}
        />
      )}
      {voice && (
        <VoiceStudio
          edit={room}
          name={name}
          onEdit={onPatch}
          onMove={move}
          onRotate={rotate}
          onClose={() => setVoice(false)}
        />
      )}
    </div>
  )
}
