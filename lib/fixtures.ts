import type { Spec } from "./model"
import type { Category, Placement, Product, Size, Surface } from "./types"

const fixture = (
  id: string,
  name: string,
  category: Category,
  placement: Placement,
  dims: Size,
  spec: Spec,
  extra: { top?: Surface; hosts?: Category[] } = {}
): Product => ({
  id: `fx-${id}`,
  name,
  maker: "Already there",
  type: name,
  category,
  placement,
  rooms: [],
  styles: [],
  price: 0,
  materials: [],
  description: "",
  dims,
  spec,
  ...extra,
})

const flat = (d: Size): Surface => ({ y: d.h, w: d.w, d: d.d, z: 0 })
const ceramic = { body: ["#fbfbf9", "ceramic"] } as Spec["mats"]
const steel = { body: ["#c6c9cb", "metal"] } as Spec["mats"]
const screen = { body: ["#17191b", "plastic"] } as Spec["mats"]
const cabinet = {
  body: ["#f1f0ec", "paint"],
  front: ["#f1f0ec", "paint"],
  top: ["#d9c3a0", "wood"],
} as Spec["mats"]

const counterSpec: Spec = {
  family: "case",
  panel: 1.8,
  base: { type: "plinth", height: 9 },
  top: { overhang: 1, thickness: 3.8 },
  split: "cols",
  groups: [{ size: 1, cells: [{ size: 1, type: "door", handle: "edge" }] }],
  mats: cabinet,
}

const base: Size = { w: 60, d: 64, h: 91 }

export const FIXTURES: Product[] = [
  fixture(
    "tv",
    "Your TV",
    "tv",
    "surface",
    { w: 123, d: 24, h: 76 },
    { family: "fixture", kind: "tv", legs: "feet", mats: screen },
    { hosts: ["media", "sideboard"] }
  ),
  fixture(
    "monitor",
    "Your screen",
    "computer",
    "surface",
    { w: 61, d: 20, h: 46 },
    { family: "fixture", kind: "monitor", mats: screen },
    { hosts: ["desk"] }
  ),
  fixture(
    "laptop",
    "Your laptop",
    "computer",
    "surface",
    { w: 32, d: 24, h: 22 },
    {
      family: "fixture",
      kind: "laptop",
      mats: { body: ["#aeb2b5", "metal"] },
    },
    { hosts: ["desk"] }
  ),
  fixture(
    "toilet",
    "Toilet",
    "toilet",
    "wall",
    { w: 38, d: 66, h: 78 },
    { family: "fixture", kind: "toilet", mats: ceramic }
  ),
  fixture(
    "bathtub",
    "Bathtub",
    "bathtub",
    "wall",
    { w: 170, d: 76, h: 58 },
    { family: "fixture", kind: "bathtub", mats: ceramic }
  ),
  fixture(
    "shower",
    "Shower",
    "shower",
    "corner",
    { w: 90, d: 90, h: 205 },
    { family: "fixture", kind: "shower", mats: ceramic }
  ),
  fixture(
    "washer",
    "Washing machine",
    "laundry",
    "wall",
    { w: 60, d: 62, h: 85 },
    { family: "appliance", kind: "washer", mats: ceramic },
    { top: { y: 85, w: 60, d: 62, z: 0 } }
  ),
  fixture("counter", "Base cabinet", "counter", "wall", base, counterSpec, {
    top: flat(base),
  }),
  fixture(
    "sink",
    "Sink cabinet",
    "sink",
    "wall",
    { w: 60, d: 64, h: 91 },
    { family: "appliance", kind: "sink", bowls: 1, mats: steel }
  ),
  fixture(
    "stove",
    "Your cooker",
    "stove",
    "wall",
    { w: 60, d: 64, h: 91 },
    { family: "appliance", kind: "range", burners: 4, mats: steel }
  ),
  fixture(
    "fridge",
    "Your fridge",
    "fridge",
    "wall",
    { w: 60, d: 66, h: 185 },
    {
      family: "appliance",
      kind: "fridge",
      doors: "bottom-freezer",
      mats: steel,
    }
  ),
]

export const isFixture = (id: string) => id.startsWith("fx-")
