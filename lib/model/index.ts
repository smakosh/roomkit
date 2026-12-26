import { buildBed, type BedSpec } from "./bed"
import { buildCase, type CaseSpec } from "./case"
import { buildChair, type ChairSpec } from "./chair"
import { Kit, type Slots } from "./kit"
import { buildLamp, type LampSpec } from "./lamp"
import {
  buildAppliance,
  buildBin,
  buildDecor,
  buildFixture,
  buildMirror,
  buildPlay,
  buildRack,
  buildRug,
  buildSoft,
  buildWallShelf,
  type ApplianceSpec,
  type BinSpec,
  type DecorSpec,
  type FixtureSpec,
  type MirrorSpec,
  type PlaySpec,
  type RackSpec,
  type RugSpec,
  type SoftSpec,
  type WallShelfSpec,
} from "./misc"
import { buildPlant, type PlantSpec } from "./plant"
import { buildSofa, type SofaSpec } from "./sofa"
import { buildTable, type TableSpec } from "./table"
import type { Model, V3 } from "./types"

export type Shape =
  | CaseSpec
  | TableSpec
  | ChairSpec
  | SofaSpec
  | BedSpec
  | LampSpec
  | MirrorSpec
  | RugSpec
  | PlantSpec
  | DecorSpec
  | RackSpec
  | BinSpec
  | SoftSpec
  | ApplianceSpec
  | FixtureSpec
  | PlaySpec
  | WallShelfSpec

export type Family = Shape["family"]
export type Spec = Shape & { mats: Slots }

const MAIN: Record<Family, string[]> = {
  case: ["front", "body"],
  table: ["top", "legs"],
  chair: ["seat", "back"],
  sofa: ["cushion", "body"],
  bed: ["body", "headboard"],
  lamp: ["shade", "base"],
  mirror: ["frame"],
  rug: ["body"],
  plant: ["pot"],
  decor: ["body"],
  rack: ["body"],
  bin: ["body"],
  soft: ["body"],
  appliance: ["body"],
  fixture: ["body"],
  play: ["body"],
  "wall-shelf": ["body"],
}

const NEUTRAL: Slots = { body: ["#d9d5cd", "paint"] }

export interface Dims {
  w: number
  d: number
  h: number
}

export function buildModel(
  spec: Spec,
  dims: Dims,
  options: { interior?: boolean } = {}
): Model {
  const slots = Object.keys(spec.mats ?? {}).length ? spec.mats : NEUTRAL
  const main = MAIN[spec.family].find((s) => slots[s]) ?? Object.keys(slots)[0]
  const k = new Kit(slots, main)
  const size: V3 = [
    Math.max(1, dims.w),
    Math.max(0.6, dims.d),
    Math.max(0.6, dims.h),
  ]
  if (spec.family !== "rug" && !k.has("body"))
    k.define("body", k.mats[main].c, k.mats[main].k)
  const o = { interior: options.interior ?? true }
  switch (spec.family) {
    case "case":
      buildCase(k, spec, size, o)
      break
    case "table":
      buildTable(k, spec, size, o)
      break
    case "chair":
      buildChair(k, spec, size)
      break
    case "sofa":
      buildSofa(k, spec, size)
      break
    case "bed":
      buildBed(k, spec, size, o)
      break
    case "lamp":
      buildLamp(k, spec, size)
      break
    case "mirror":
      buildMirror(k, spec, size)
      break
    case "rug":
      buildRug(k, spec, size)
      break
    case "plant":
      buildPlant(k, spec, size)
      break
    case "decor":
      buildDecor(k, spec, size)
      break
    case "rack":
      buildRack(k, spec, size)
      break
    case "bin":
      buildBin(k, spec, size)
      break
    case "soft":
      buildSoft(k, spec, size)
      break
    case "appliance":
      buildAppliance(k, spec, size)
      break
    case "fixture":
      buildFixture(k, spec, size)
      break
    case "play":
      buildPlay(k, spec, size)
      break
    case "wall-shelf":
      buildWallShelf(k, spec, size)
      break
  }
  return k.model(size)
}

export function tinted(model: Model, color?: string): Model {
  if (!color) return model
  const base = model.mats[model.main]
  return {
    ...model,
    mats: { ...model.mats, [model.main]: { ...base, c: color } },
  }
}
