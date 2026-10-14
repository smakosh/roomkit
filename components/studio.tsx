"use client"

import * as React from "react"
import {
  ArrowLeftIcon,
  BoxesIcon,
  Loader2Icon,
  MoveIcon,
  PencilIcon,
  RefreshCwIcon,
  RotateCcwIcon,
} from "lucide-react"
import { toast } from "sonner"

import {
  EnginePicker,
  engineModel,
  engineName,
  type EngineState,
} from "@/components/engine-picker"
import { PhotoPanel, type PhotoResult } from "@/components/photo-panel"
import { ProductCard } from "@/components/product-card"
import { RoomScene, type Move } from "@/components/room-scene"
import { useSpriteReady } from "@/components/sprite-sheet"
import { Wizard, type Draft } from "@/components/wizard"
import { Badge } from "@/components/ui/badge"
import { Button } from "@/components/ui/button"
import { Card } from "@/components/ui/card"
import { Skeleton } from "@/components/ui/skeleton"
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs"
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group"
import { PRODUCTS, registerProducts } from "@/lib/catalog"
import stats from "@/lib/ikea-stats.json"
import { composeRoom, type Composition } from "@/lib/layout"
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
import type { Answers, Design, Lighting, RoomType } from "@/lib/types"

interface Run {
  id: string
  answers: Answers
  design: Design
  composition: Composition
  original: Composition
  photos: PhotoResult[]
}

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

export function Studio() {
  const spriteReady = useSpriteReady()
  const [engine, setEngine] = React.useState<EngineState>({
    mode: "instant",
    instantModel: INSTANT_MODELS[0].id,
    textModel: TEXT_MODELS[0].id,
    embeddingModel: EMBEDDING_MODELS[0].id,
    decisionModel: DECISION_MODELS[0].id,
  })
  const [step, setStep] = React.useState(0)
  const [draft, setDraft] = React.useState<Draft>({})
  const [busy, setBusy] = React.useState(false)
  const [runs, setRuns] = React.useState<Run[]>([])
  const [activeRunId, setActiveRunId] = React.useState<string | null>(null)
  const [view, setView] = React.useState<"brief" | "result">("brief")

  const activeRun = runs.find((r) => r.id === activeRunId) ?? null

  const onDraft = (next: Draft) => {
    if (next.room !== draft.room) next = { ...next, focus: undefined }
    setDraft(next)
  }

  async function compose(answers: Answers) {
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
      const run: Run = {
        id: crypto.randomUUID(),
        answers,
        design,
        composition,
        original: composition,
        photos: [],
      }
      setRuns((prev) => [run, ...prev])
      setActiveRunId(run.id)
      setView("result")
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

  return (
    <div className="paper min-h-svh">
      <header className="z-20 border-b border-border/60 bg-background/95 backdrop-blur sm:sticky sm:top-0">
        <div className="mx-auto flex max-w-[92rem] flex-wrap items-center gap-4 px-4 py-3 sm:px-8">
          <button
            type="button"
            onClick={() => setView("brief")}
            className="flex items-center gap-2"
          >
            <BoxesIcon className="size-5" />
            <span className="font-heading text-2xl leading-none">Roomkit</span>
            <span className="hidden font-mono text-[10px] tracking-wider text-muted-foreground uppercase sm:inline">
              sprite interiors
            </span>
          </button>
          <div className="ml-auto">
            <EnginePicker value={engine} onChange={setEngine} />
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[92rem] px-4 py-8 sm:px-8 sm:py-12">
        {view === "brief" || !activeRun ? (
          <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
            <Wizard
              step={step}
              draft={draft}
              onDraft={onDraft}
              onStep={setStep}
              onSubmit={submit}
              busy={busy}
            />
            <LivePreview
              draft={draft}
              ready={spriteReady}
              busy={busy}
              runs={runs}
              onOpenRun={(id) => {
                setActiveRunId(id)
                setView("result")
              }}
            />
          </div>
        ) : (
          <Result
            key={activeRun.id}
            run={activeRun}
            runs={runs}
            busy={busy}
            engineLabel={modelLabel(engineModel(engine))}
            onSelectRun={setActiveRunId}
            onRegenerate={() => compose(activeRun.answers)}
            onEdit={() => {
              setDraft(activeRun.answers)
              setStep(4)
              setView("brief")
            }}
            onLayout={(composition) =>
              setRuns((prev) =>
                prev.map((r) =>
                  r.id === activeRun.id ? { ...r, composition } : r
                )
              )
            }
            onPhoto={(photo) =>
              setRuns((prev) =>
                prev.map((r) =>
                  r.id === activeRun.id
                    ? { ...r, photos: [photo, ...r.photos] }
                    : r
                )
              )
            }
          />
        )}
      </main>

      <footer className="mx-auto max-w-[92rem] px-4 pb-10 font-mono text-[10px] tracking-wider text-muted-foreground uppercase sm:px-8">
        {stats.products.toLocaleString("en-US")} IKEA products in{" "}
        {stats.categories} categories · each rendered to its own isometric SVG
        from Kenney (CC0) models at real size and colour · models via LLM
        Gateway
      </footer>
    </div>
  )
}

function LivePreview({
  draft,
  ready,
  busy,
  runs,
  onOpenRun,
}: {
  draft: Draft
  ready: boolean
  busy: boolean
  runs: Run[]
  onOpenRun: (id: string) => void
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
    <aside className="flex flex-col gap-4 lg:sticky lg:top-24">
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
      {runs.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-mono text-[10px] tracking-wider text-muted-foreground uppercase">
            Previous
          </span>
          {runs.map((r) => (
            <Button
              key={r.id}
              variant="outline"
              size="sm"
              onClick={() => onOpenRun(r.id)}
            >
              {r.design.title}
            </Button>
          ))}
        </div>
      )}
    </aside>
  )
}

function Result({
  run,
  runs,
  busy,
  engineLabel,
  onSelectRun,
  onRegenerate,
  onEdit,
  onLayout,
  onPhoto,
}: {
  run: Run
  runs: Run[]
  busy: boolean
  engineLabel: string
  onSelectRun: (id: string) => void
  onRegenerate: () => void
  onEdit: () => void
  onLayout: (composition: Composition) => void
  onPhoto: (photo: PhotoResult) => void
}) {
  const { design, answers, composition } = run
  const [hovered, setHovered] = React.useState<string | null>(null)
  const [lighting, setLighting] = React.useState<Lighting>(design.lighting)
  const sceneRef = React.useRef<SVGSVGElement>(null)
  const ready = useSpriteReady()

  const picks = design.items.filter((i) => PRODUCTS.has(i.productId))
  const numbering = React.useMemo(
    () => new Map(picks.map((p, i) => [p.productId, i + 1])),
    [picks]
  )
  const half = Math.ceil(picks.length / 2)
  const total = picks.reduce((s, p) => s + PRODUCTS.get(p.productId)!.price, 0)

  const edited = composition !== run.original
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
        style={{ animationDelay: `${(offset + i) * 70 + 200}ms` }}
      />
    ))

  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-2">
          <Button variant="ghost" size="sm" onClick={onEdit}>
            <ArrowLeftIcon data-icon="inline-start" />
            Brief
          </Button>
          {runs.length > 1 && (
            <ToggleGroup
              type="single"
              size="sm"
              variant="outline"
              value={run.id}
              onValueChange={(v) => v && onSelectRun(v)}
              className="flex flex-wrap"
            >
              {runs.map((r, i) => (
                <ToggleGroupItem
                  key={r.id}
                  value={r.id}
                  className="data-[state=on]:bg-accent"
                >
                  #{runs.length - i} · {modelLabel(r.design.engine.model)}
                </ToggleGroupItem>
              ))}
            </ToggleGroup>
          )}
          <div className="ml-auto flex gap-2">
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
              {roomLabel(answers.room)} · {answers.style} ·{" "}
              {PALETTES[answers.palette]?.label}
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
              ${total.toLocaleString("en-US")} total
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
          <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,2.1fr)_minmax(0,1fr)] lg:items-center">
            <div className="order-2 flex flex-col gap-4 lg:order-1">
              {cards(picks.slice(0, half), 0)}
            </div>
            <div className="order-1 flex flex-col gap-3 lg:order-2">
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
                    className="aspect-[5/4] w-full"
                  />
                ) : (
                  <Skeleton className="aspect-[5/4] w-full" />
                )}
              </Card>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2 text-xs text-muted-foreground">
                  <MoveIcon className="size-3.5" />
                  <span>Drag any piece to rearrange</span>
                  {edited && (
                    <Button
                      size="xs"
                      variant="ghost"
                      onClick={() => onLayout(run.original)}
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
                  onValueChange={(v) => v && setLighting(v as Lighting)}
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
            design={{ ...design, lighting }}
            sceneRef={sceneRef}
            results={run.photos}
            onResult={onPhoto}
          />
        </TabsContent>
      </Tabs>
    </div>
  )
}
