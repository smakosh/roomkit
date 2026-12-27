"use client"

import * as React from "react"
import {
  CheckIcon,
  SparklesIcon,
  Trash2Icon,
  WandSparklesIcon,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Slider } from "@/components/ui/slider"
import { rearrange, resize, type Edited, type RoomEdit } from "@/lib/edit"
import { clampSize, SIZE_LIMITS } from "@/lib/layout"
import { LIGHTING_OPTIONS, PALETTES } from "@/lib/options"
import {
  FLOOR_TEXTURES,
  WALL_TEXTURES,
  type FloorTexture,
  type Palette,
  type WallTexture,
} from "@/lib/types"
import { cn } from "@/lib/utils"

const WALLS = [
  "#ffffff",
  "#ece4d8",
  "#dae1d3",
  "#e1eaef",
  "#efdccb",
  "#d8c6b0",
  "#9fb09a",
  "#8ea9bd",
  "#c98f76",
  "#5f6f5c",
  "#35514f",
  "#2b3442",
]
const FLOORS = [
  "#e6d3b1",
  "#d6b98f",
  "#c9a27e",
  "#b9805b",
  "#8a5f43",
  "#6b4a3a",
  "#cfcdc8",
  "#8d8a85",
  "#e9e6df",
  "#4a4643",
]
const FLOOR_NAME: Record<FloorTexture, string> = {
  plain: "Plain",
  planks: "Planks",
  herringbone: "Herringbone",
  tiles: "Tiles",
  checker: "Checks",
  concrete: "Concrete",
  carpet: "Carpet",
}
const WALL_NAME: Record<WallTexture, string> = {
  plain: "Paint",
  stripes: "Stripes",
  brick: "Brick",
  panelling: "Panels",
  tiles: "Tiles",
}

function Swatches({
  list,
  value,
  onPick,
  label,
}: {
  list: string[]
  value: string
  onPick: (c: string) => void
  label: string
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {list.map((c) => (
        <button
          key={c}
          type="button"
          aria-label={`${label} ${c}`}
          aria-pressed={value.toLowerCase() === c}
          onClick={() => onPick(c)}
          className="grid size-9 place-items-center rounded-full border-[1.5px] border-foreground/25 transition-transform hover:scale-110 aria-pressed:border-foreground"
          style={{ background: c }}
        >
          {value.toLowerCase() === c && (
            <CheckIcon className="size-4 text-white mix-blend-difference" />
          )}
        </button>
      ))}
      <label
        className="relative grid size-9 cursor-pointer place-items-center rounded-full border-[1.5px] border-dashed border-foreground text-lg leading-none font-bold focus-within:ring-3 focus-within:ring-ring/40"
        title="Your own colour"
      >
        +
        <input
          type="color"
          aria-label={`Your own ${label.toLowerCase()}`}
          value={value}
          onChange={(e) => onPick(e.target.value)}
          className="absolute inset-0 cursor-pointer opacity-0"
        />
      </label>
    </div>
  )
}

function Pills<T extends string>({
  list,
  names,
  value,
  onPick,
}: {
  list: readonly T[]
  names: Record<T, string>
  value: T
  onPick: (v: T) => void
}) {
  return (
    <div className="flex flex-wrap gap-1.5">
      {list.map((v) => (
        <button
          key={v}
          type="button"
          aria-pressed={v === value}
          onClick={() => onPick(v)}
          className="rounded-full border-[1.5px] border-border px-3 py-1.5 text-sm font-bold transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-foreground aria-pressed:text-background"
        >
          {names[v]}
        </button>
      ))}
    </div>
  )
}

const Block = ({
  title,
  children,
}: {
  title: string
  children: React.ReactNode
}) => (
  <section className="flex flex-col gap-3 border-b border-border py-5 first:pt-1 last:border-0">
    <h3 className="text-lg">{title}</h3>
    {children}
  </section>
)

export function RoomPanel({
  edit,
  onEdit,
  onArrange,
  onRedo,
  onRemove,
}: {
  edit: RoomEdit
  onEdit: (next: RoomEdit) => void
  onArrange: (next: Edited) => void
  onRedo: () => void
  onRemove: () => void
}) {
  const { spec } = edit.composition
  const [draft, setDraft] = React.useState<{ w: number; d: number } | null>(
    null
  )
  const size = draft ?? { w: spec.w, d: spec.d }
  const [lo, hi] = SIZE_LIMITS[edit.answers.room]
  const paint = (patch: Partial<Palette>) =>
    onEdit({
      ...edit,
      design: {
        ...edit.design,
        palette: { ...edit.design.palette, ...patch },
      },
    })
  const garden = spec.outdoor === "garden"
  return (
    <div className="scroll-slim min-h-0 flex-1 overflow-y-auto px-4 pb-6">
      <Block title="Size">
        {(["w", "d"] as const).map((axis) => (
          <label key={axis} className="flex items-center gap-3 text-sm">
            <span className="w-12 shrink-0 font-bold">
              {axis === "w" ? "Width" : "Depth"}
            </span>
            <Slider
              min={lo[axis]}
              max={Math.max(hi[axis], size[axis])}
              step={10}
              value={[size[axis]]}
              onValueChange={([v]) => setDraft({ ...size, [axis]: v })}
              onValueCommit={([v]) => {
                setDraft(null)
                onArrange(
                  resize(
                    edit,
                    clampSize(edit.answers.room, { ...size, [axis]: v })
                  )
                )
              }}
              aria-label={axis === "w" ? "Width in cm" : "Depth in cm"}
            />
            <span className="num w-16 shrink-0 text-right font-extrabold">
              {size[axis]} cm
            </span>
          </label>
        ))}
        <p className="num text-sm text-muted-foreground">
          {((size.w * size.d) / 10000).toFixed(1)} m². The furniture is placed
          again when the size changes.
        </p>
        <Button
          variant="secondary"
          size="sm"
          className="self-start"
          onClick={() => onArrange(rearrange(edit))}
        >
          <WandSparklesIcon />
          Arrange it for me
        </Button>
      </Block>

      <Block title="Light">
        <div className="grid grid-cols-2 gap-2">
          {LIGHTING_OPTIONS.map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={edit.design.lighting === o.value}
              onClick={() =>
                onEdit({
                  ...edit,
                  design: { ...edit.design, lighting: o.value },
                })
              }
              className="rounded-xl border-[1.5px] border-border p-3 text-left text-sm font-bold transition-colors hover:border-foreground aria-pressed:border-foreground aria-pressed:bg-sun aria-pressed:text-[#111]"
            >
              {o.label}
            </button>
          ))}
        </div>
      </Block>

      {!garden && (
        <>
          <Block title="Walls">
            <Swatches
              label="Wall colour"
              list={WALLS}
              value={edit.design.palette.wall}
              onPick={(wall) => paint({ wall })}
            />
            {!spec.outdoor && (
              <Pills
                list={WALL_TEXTURES}
                names={WALL_NAME}
                value={edit.finish?.wall ?? "plain"}
                onPick={(wall) =>
                  onEdit({ ...edit, finish: { ...edit.finish, wall } })
                }
              />
            )}
          </Block>
          <Block title="Floor">
            <Swatches
              label="Floor colour"
              list={FLOORS}
              value={edit.design.palette.floor}
              onPick={(floor) => paint({ floor })}
            />
            <Pills
              list={FLOOR_TEXTURES}
              names={FLOOR_NAME}
              value={edit.finish?.floor ?? "planks"}
              onPick={(floor) =>
                onEdit({ ...edit, finish: { ...edit.finish, floor } })
              }
            />
          </Block>
          <Block title="Whole palettes">
            <div className="grid grid-cols-2 gap-2">
              {Object.entries(PALETTES).map(([id, p]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => paint(p.colors)}
                  className={cn(
                    "flex flex-col gap-2 rounded-xl border-[1.5px] border-border p-2.5 text-left text-xs font-bold transition-colors hover:border-foreground",
                    edit.design.palette.wall === p.colors.wall &&
                      "border-foreground"
                  )}
                >
                  <span className="flex h-6 overflow-hidden rounded-md">
                    {(
                      ["wall", "floor", "wood", "fabric", "accent"] as const
                    ).map((k) => (
                      <span
                        key={k}
                        className="flex-1"
                        style={{ background: p.colors[k] }}
                      />
                    ))}
                  </span>
                  {p.label}
                </button>
              ))}
            </div>
          </Block>
        </>
      )}
      <div className="flex flex-wrap gap-2 pt-5">
        <Button variant="outline" size="sm" onClick={onRedo}>
          <SparklesIcon />
          Answer the questions again
        </Button>
        <Button variant="destructive" size="sm" onClick={onRemove}>
          <Trash2Icon />
          Delete room
        </Button>
      </div>
    </div>
  )
}
