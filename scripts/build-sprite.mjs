import { createHash } from "node:crypto"
import { mkdirSync, writeFileSync } from "node:fs"
import { loadModel, renderModel, transformModel } from "./sprite-lib.mjs"

const DIR = "assets/kenney"
const NATURE_DIR = "assets/kenney-nature"

const MODELS = [
  "bathroomCabinet",
  "bathroomCabinetDrawer",
  "bathroomMirror",
  "bathroomSink",
  "bathroomSinkSquare",
  "bathtub",
  "bear",
  "bedBunk",
  "bedDouble",
  "bedSingle",
  "benchCushion",
  "benchCushionLow",
  "bookcaseClosed",
  "bookcaseClosedDoors",
  "bookcaseClosedWide",
  "bookcaseOpen",
  "bookcaseOpenLow",
  "books",
  "cabinetBed",
  "cabinetBedDrawer",
  "cabinetBedDrawerTable",
  "cabinetTelevision",
  "cabinetTelevisionDoors",
  "ceilingFan",
  "chair",
  "chairCushion",
  "chairDesk",
  "chairModernCushion",
  "chairModernFrameCushion",
  "chairRounded",
  "coatRackStanding",
  "computerKeyboard",
  "computerScreen",
  "desk",
  "deskCorner",
  "dryer",
  "hoodLarge",
  "hoodModern",
  "kitchenBar",
  "kitchenBarEnd",
  "kitchenBlender",
  "kitchenCabinet",
  "kitchenCabinetDrawer",
  "kitchenCabinetUpper",
  "kitchenCabinetUpperDouble",
  "kitchenCabinetUpperLow",
  "kitchenCoffeeMachine",
  "kitchenFridge",
  "kitchenFridgeBuiltIn",
  "kitchenFridgeLarge",
  "kitchenFridgeSmall",
  "kitchenMicrowave",
  "kitchenSink",
  "kitchenStove",
  "kitchenStoveElectric",
  "lampRoundFloor",
  "lampRoundTable",
  "lampSquareCeiling",
  "lampSquareFloor",
  "lampSquareTable",
  "lampWall",
  "laptop",
  "loungeChair",
  "loungeChairRelax",
  "loungeDesignChair",
  "loungeDesignSofa",
  "loungeDesignSofaCorner",
  "loungeSofa",
  "loungeSofaCorner",
  "loungeSofaLong",
  "loungeSofaOttoman",
  "pillow",
  "pillowBlue",
  "pillowBlueLong",
  "pillowLong",
  "plantSmall1",
  "plantSmall2",
  "plantSmall3",
  "pottedPlant",
  "radio",
  "rugDoormat",
  "rugRectangle",
  "rugRound",
  "rugRounded",
  "rugSquare",
  "shower",
  "showerRound",
  "sideTable",
  "sideTableDrawers",
  "speaker",
  "speakerSmall",
  "stoolBar",
  "stoolBarSquare",
  "table",
  "tableCloth",
  "tableCoffee",
  "tableCoffeeGlass",
  "tableCoffeeGlassSquare",
  "tableCoffeeSquare",
  "tableCross",
  "tableCrossCloth",
  "tableGlass",
  "tableRound",
  "televisionModern",
  "televisionVintage",
  "toaster",
  "toilet",
  "toiletSquare",
  "trashcan",
  "washer",
  "washerDryerStacked",
  "bench",
  "cardboardBoxClosed",
  "cardboardBoxOpen",
  "coatRack",
  "kitchenCabinetCornerInner",
  "kitchenCabinetCornerRound",
  "kitchenCabinetUpperCorner",
  "paneling",
  "stairs",
  "stairsCorner",
  "stairsOpen",
  "stairsOpenSingle",
  "televisionAntenna",
  "doorway",
  "doorwayFront",
  "doorwayOpen",
]

const NATURE = [
  "tree_oak",
  "tree_default",
  "tree_small",
  "tree_palm",
  "tree_pineRoundA",
  "tree_detailed",
  "plant_bush",
  "plant_bushLarge",
  "plant_bushSmall",
  "plant_bushDetailed",
  "flower_redA",
  "flower_yellowA",
  "flower_purpleA",
  "pot_large",
  "pot_small",
  "rock_largeA",
  "rock_smallA",
  "stump_round",
  "log",
  "path_stone",
  "statue_column",
  "mushroom_red",
  "lily_large",
]

const FENCES = [
  "fence_simple",
  "fence_simpleHigh",
  "fence_planks",
  "fence_gate",
]

const SHELL = [
  "wall",
  "wallWindow",
  "wallWindowSlide",
  "wallDoorway",
  "wallDoorwayWide",
  "wallCorner",
  "wallHalf",
]

const VARIANTS = { z: 180, x: 270 }
const ALL_VARIANTS = { z: 180, x: 270, nz: 0, nx: 90 }

const VARS = {
  wood: ["w", "--wood", "#d9935b", 1],
  woodDark: ["w", "--wood", "#d9935b", 0.76],
  carpet: ["f", "--fabric", "#e0625a", 1],
  carpetDarker: ["f", "--fabric", "#e0625a", 0.66],
  carpetBlue: ["a", "--accent", "#5b84dd", 1],
  carpetWhite: ["l", "--linen", "#f6f4ee", 1],
}
const SHELL_VARS = {
  _defaultMat: ["s", "--wall", "#ece6da", 1],
  wood: ["t", "--trim", "#f4efe6", 1],
}
const FLOOR_VARS = { wood: ["g", "--floor", "#c8a27a", 1] }
const NATURE_VARS = {
  grass: ["e", "--leaf", "#6fae62", 0.9],
  leafsGreen: ["e", "--leaf", "#6fae62", 1],
  leafsDark: ["e", "--leaf", "#6fae62", 0.7],
  wood: ["w", "--wood", "#d9935b", 1],
  woodDark: ["w", "--wood", "#d9935b", 0.76],
  woodBark: ["w", "--wood", "#d9935b", 0.82],
  woodBarkDark: ["w", "--wood", "#d9935b", 0.64],
  woodInner: ["l", "--linen", "#f6f4ee", 0.9],
}
const FENCE_VARS = {
  wood: ["w", "--wood", "#d9935b", 1],
  woodDark: ["w", "--wood", "#d9935b", 0.78],
}
const GRASS_VARS = { grass: ["e", "--leaf", "#6fae62", 0.9] }

const classes = new Map()
const hex = (c, s) =>
  "#" +
  c
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v * s)) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")

function materialResolver(overrides) {
  return (mat, shade, kd) => {
    const v = overrides[mat] || VARS[mat]
    if (mat === "lamp") {
      const name = "lamp"
      classes.set(name, `fill:var(--lamp,#ffe9a0);stroke:var(--lamp,#ffe9a0)`)
      return name
    }
    if (v) {
      const [prefix, cssVar, fallback, factor] = v
      const pct = Math.round((shade * factor * 100) / 3) * 3
      const name = `${prefix}${pct}`
      const color = `color-mix(in srgb,var(${cssVar},${fallback}) ${pct}%,#000)`
      classes.set(name, `fill:${color};stroke:${color}`)
      return name
    }
    const color = hex(kd, Math.round(shade * 30) / 30)
    const name = `c${color.slice(1)}`
    const extra = mat === "glass" ? ";fill-opacity:.82" : ""
    classes.set(name, `fill:${color};stroke:${color}${extra}`)
    return name
  }
}

const manifest = {}
const symbols = []

function addSymbol(id, model, rot, overrides, ambient = 0.55, dir = DIR) {
  const m = transformModel(loadModel(dir, model), rot)
  const r = renderModel(m, materialResolver(overrides), ambient)
  manifest[id] = {
    model,
    viewBox: r.viewBox,
    size: m.size.map((v) => Math.round(v * 1000) / 1000),
  }
  symbols.push(
    `<symbol id="${id}" viewBox="${r.viewBox.join(" ")}" overflow="visible">${r.paths
      .map((p) => `<path class="${p.cls}" d="${p.d}"/>`)
      .join("")}</symbol>`
  )
}

for (const model of MODELS)
  for (const [variant, rot] of Object.entries(ALL_VARIANTS))
    addSymbol(`${model}-${variant}`, model, rot, {})
for (const model of NATURE)
  for (const [variant, rot] of Object.entries(ALL_VARIANTS))
    addSymbol(`${model}-${variant}`, model, rot, NATURE_VARS, 0.6, NATURE_DIR)
for (const model of FENCES)
  for (const [variant, rot] of Object.entries(VARIANTS))
    addSymbol(`${model}-${variant}`, model, rot, FENCE_VARS, 0.8, NATURE_DIR)
addSymbol("ground_grass", "ground_grass", 0, GRASS_VARS, 0.8, NATURE_DIR)
for (const model of SHELL)
  for (const [variant, rot] of Object.entries(VARIANTS))
    addSymbol(`${model}-${variant}`, model, rot, SHELL_VARS, 0.8)
addSymbol("floorFull", "floorFull", 0, FLOOR_VARS, 0.8)

const glow = (id, color) =>
  `<radialGradient id="g-${id}"><stop offset="0" stop-color="${color}" stop-opacity=".9"/><stop offset=".45" stop-color="${color}" stop-opacity=".35"/><stop offset="1" stop-color="${color}" stop-opacity="0"/></radialGradient>`
const GLOWS = {
  warm: "#ffcf7a",
  cool: "#bfe0ff",
  day: "#fff6dc",
  candle: "#ff9f4a",
}

const fx = [
  ...Object.keys(GLOWS).map(
    (k) =>
      `<symbol id="fx-glow-${k}" viewBox="-100 -100 200 200" overflow="visible"><circle r="100" fill="url(#g-${k})"/></symbol>`
  ),
  ...Object.keys(GLOWS).map(
    (k) =>
      `<symbol id="fx-pool-${k}" viewBox="-100 -50 200 100" overflow="visible"><ellipse rx="100" ry="50" fill="url(#g-${k})"/></symbol>`
  ),
  `<symbol id="fx-beam-z" viewBox="0 0 100 100" overflow="visible"><path d="M0 0L60 30L160 80L100 50Z" fill="url(#g-beam)"/></symbol>`,
]

const defs =
  Object.entries(GLOWS)
    .map(([k, c]) => glow(k, c))
    .join("") +
  `<linearGradient id="g-beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff7e0" stop-opacity=".55"/><stop offset="1" stop-color="#fff7e0" stop-opacity="0"/></linearGradient>`

const css = [...classes].map(([k, v]) => `.${k}{${v}}`).join("")
const svg = `<svg xmlns="http://www.w3.org/2000/svg" id="room-sprite" style="position:absolute;width:0;height:0;overflow:hidden" aria-hidden="true"><defs><style>#room-sprite symbol{stroke-width:.7;stroke-linejoin:round}${css}</style>${defs}</defs>${symbols.join("")}${fx.join("")}</svg>`

mkdirSync("public", { recursive: true })
writeFileSync("public/room-sprite.svg", svg)
writeFileSync("lib/sprite-manifest.json", JSON.stringify(manifest))
const version = createHash("sha256").update(svg).digest("hex").slice(0, 10)
writeFileSync(
  "lib/sprite-version.ts",
  `export const SPRITE_VERSION = "${version}"\n`
)
console.log(
  `sprite: ${(svg.length / 1024).toFixed(0)}KB, ${symbols.length} symbols, ${classes.size} classes`
)
