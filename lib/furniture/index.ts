import type { Category } from "@/lib/types"

import appliance from "./appliance.md"
import armchair from "./armchair.md"
import audio from "./audio.md"
import bar from "./bar.md"
import barStool from "./bar-stool.md"
import bathStorage from "./bath-storage.md"
import bathtub from "./bathtub.md"
import bed from "./bed.md"
import bench from "./bench.md"
import bin from "./bin.md"
import coatRack from "./coat-rack.md"
import coffeeTable from "./coffee-table.md"
import computer from "./computer.md"
import counter from "./counter.md"
import crib from "./crib.md"
import decor from "./decor.md"
import desk from "./desk.md"
import deskChair from "./desk-chair.md"
import diningChair from "./dining-chair.md"
import diningTable from "./dining-table.md"
import dresser from "./dresser.md"
import fridge from "./fridge.md"
import hood from "./hood.md"
import lampCeiling from "./lamp-ceiling.md"
import lampFloor from "./lamp-floor.md"
import lampTable from "./lamp-table.md"
import lampWall from "./lamp-wall.md"
import laundry from "./laundry.md"
import lounger from "./lounger.md"
import media from "./media.md"
import mirror from "./mirror.md"
import nightstand from "./nightstand.md"
import ottoman from "./ottoman.md"
import plant from "./plant.md"
import rug from "./rug.md"
import shoeStorage from "./shoe-storage.md"
import shelving from "./shelving.md"
import shower from "./shower.md"
import sideTable from "./side-table.md"
import sideboard from "./sideboard.md"
import sink from "./sink.md"
import sofa from "./sofa.md"
import stove from "./stove.md"
import toilet from "./toilet.md"
import tv from "./tv.md"
import upperCabinet from "./upper-cabinet.md"
import vanity from "./vanity.md"
import wardrobe from "./wardrobe.md"
import basket from "./basket.md"
import cushion from "./cushion.md"
import curtain from "./curtain.md"
import parasol from "./parasol.md"
import pantry from "./pantry.md"
import wallShelf from "./wall-shelf.md"
import wallArt from "./wall-art.md"
import stool from "./stool.md"
import cart from "./cart.md"
import highChair from "./high-chair.md"
import play from "./play.md"
import grill from "./grill.md"
import dressingTable from "./dressing-table.md"

export const GUIDES: Record<Category, string> = {
  appliance,
  armchair,
  audio,
  bar,
  "bar-stool": barStool,
  "bath-storage": bathStorage,
  bathtub,
  bed,
  bench,
  bin,
  "coat-rack": coatRack,
  "coffee-table": coffeeTable,
  computer,
  counter,
  crib,
  decor,
  desk,
  "desk-chair": deskChair,
  "dining-chair": diningChair,
  "dining-table": diningTable,
  dresser,
  fridge,
  hood,
  "lamp-ceiling": lampCeiling,
  "lamp-floor": lampFloor,
  "lamp-table": lampTable,
  "lamp-wall": lampWall,
  laundry,
  lounger,
  media,
  mirror,
  nightstand,
  ottoman,
  plant,
  rug,
  "shoe-storage": shoeStorage,
  shelving,
  shower,
  "side-table": sideTable,
  sideboard,
  sink,
  sofa,
  stove,
  toilet,
  tv,
  "upper-cabinet": upperCabinet,
  vanity,
  wardrobe,
  basket,
  cushion,
  curtain,
  parasol,
  pantry,
  "wall-shelf": wallShelf,
  "wall-art": wallArt,
  stool,
  cart,
  "high-chair": highChair,
  play,
  grill,
  "dressing-table": dressingTable,
}

export type GuideSection =
  "Role" | "When it belongs" | "How to choose" | "Placement and pairing"

export function guideSection(category: Category, section: GuideSection) {
  const [, body = ""] = GUIDES[category].split(`## ${section}\n`)
  return body.split("\n## ")[0].trim()
}
export function guideTitle(category: Category) {
  return GUIDES[category].split("\n")[0].replace(/^# /, "")
}

export function guideBody(category: Category) {
  return GUIDES[category].split("<!-- Everything below is generated")[0].trim()
}
