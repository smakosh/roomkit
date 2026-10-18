import { mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { cpus } from "node:os"
import {
  Worker,
  isMainThread,
  parentPort,
  workerData,
} from "node:worker_threads"
import { loadModel, renderModel, transformModel } from "../sprite-lib.mjs"
import { parseMeasure, toCm } from "./taxonomy.mjs"

const DIR = "assets/kenney"
const UNIT_CM = 200
const ALL_VARIANTS = { z: 180, x: 270, nz: 0, nx: 90 }

const SPEC = {
  lounger: {
    place: "center",
    d: [70, 200, 90],
    r: [
      [50, 110],
      [120, 230],
      [30, 120],
    ],
    two: "wd",
    one: "w",
  },
  sofa: {
    place: "wall",
    d: [200, 90, 82],
    r: [
      [120, 380],
      [70, 300],
      [60, 110],
    ],
    two: "wd",
    one: "w",
  },
  armchair: {
    place: "corner",
    d: [80, 85, 90],
    r: [
      [45, 140],
      [50, 160],
      [60, 130],
    ],
    two: "wd",
    one: "h",
  },
  ottoman: {
    place: "center",
    d: [60, 60, 42],
    r: [
      [30, 140],
      [30, 100],
      [25, 55],
    ],
    two: "wd",
    one: "w",
  },
  "coffee-table": {
    place: "center",
    d: [110, 60, 45],
    r: [
      [40, 180],
      [40, 120],
      [30, 60],
    ],
    two: "wd",
    one: "w",
  },
  "side-table": {
    place: "wall",
    d: [50, 45, 55],
    r: [
      [25, 110],
      [25, 70],
      [35, 80],
    ],
    two: "wd",
    one: "w",
  },
  media: {
    place: "wall",
    d: [150, 42, 55],
    r: [
      [50, 330],
      [25, 60],
      [30, 200],
    ],
    two: "wh",
    one: "w",
  },
  sideboard: {
    place: "wall",
    d: [140, 45, 80],
    r: [
      [60, 240],
      [30, 60],
      [50, 120],
    ],
    two: "wh",
    one: "w",
  },
  shelving: {
    place: "wall",
    d: [80, 35, 180],
    r: [
      [30, 300],
      [20, 65],
      [30, 240],
    ],
    two: "wh",
    one: "w",
  },
  wardrobe: {
    place: "wall",
    d: [100, 58, 200],
    r: [
      [40, 300],
      [35, 70],
      [100, 240],
    ],
    two: "wh",
    one: "w",
  },
  dresser: {
    place: "wall",
    d: [80, 48, 80],
    r: [
      [30, 200],
      [30, 60],
      [40, 150],
    ],
    two: "wh",
    one: "w",
  },
  "lamp-floor": {
    place: "corner",
    d: [35, 35, 160],
    r: [
      [15, 90],
      [15, 90],
      [90, 210],
    ],
    two: "wh",
    one: "h",
  },
  "lamp-table": {
    place: "surface",
    d: [25, 25, 45],
    r: [
      [8, 60],
      [8, 60],
      [12, 80],
    ],
    two: "wh",
    one: "h",
    hosts: [
      "nightstand",
      "side-table",
      "desk",
      "media",
      "dresser",
      "sideboard",
    ],
  },
  "lamp-ceiling": {
    place: "ceiling",
    d: [40, 40, 30],
    r: [
      [12, 120],
      [12, 120],
      [10, 60],
    ],
    two: "wh",
    one: "w",
  },
  "lamp-wall": {
    place: "wallMount",
    d: [20, 18, 25],
    r: [
      [8, 80],
      [8, 40],
      [8, 70],
    ],
    two: "wh",
    one: "h",
  },
  rug: {
    place: "center",
    d: [200, 140, 1.5],
    r: [
      [40, 340],
      [40, 300],
      [1, 3],
    ],
    two: "wd",
    one: "w",
  },
  plant: {
    place: "corner",
    d: [40, 40, 90],
    r: [
      [10, 90],
      [10, 90],
      [15, 200],
    ],
    two: "wh",
    one: "h",
  },
  decor: {
    place: "surface",
    d: [15, 15, 25],
    r: [
      [5, 50],
      [5, 50],
      [5, 60],
    ],
    two: "wh",
    one: "h",
    hosts: [
      "side-table",
      "nightstand",
      "media",
      "sideboard",
      "dresser",
      "coffee-table",
      "desk",
      "shelving",
      "dining-table",
    ],
  },
  audio: {
    place: "surface",
    d: [18, 12, 22],
    r: [
      [5, 60],
      [5, 40],
      [5, 120],
    ],
    two: "wh",
    one: "h",
    hosts: [
      "side-table",
      "media",
      "nightstand",
      "shelving",
      "desk",
      "sideboard",
    ],
  },
  bed: {
    place: "wall",
    d: [160, 210, 90],
    r: [
      [80, 220],
      [180, 240],
      [25, 190],
    ],
    two: "wd",
    one: "w",
  },
  crib: {
    place: "wall",
    d: [74, 134, 85],
    r: [
      [55, 90],
      [100, 150],
      [70, 100],
    ],
    two: "wd",
    one: "w",
  },
  nightstand: {
    place: "wall",
    d: [45, 38, 58],
    r: [
      [25, 80],
      [25, 55],
      [30, 80],
    ],
    two: "wh",
    one: "w",
  },
  desk: {
    place: "wall",
    d: [120, 60, 75],
    r: [
      [60, 200],
      [35, 90],
      [65, 130],
    ],
    two: "wd",
    one: "w",
  },
  "desk-chair": {
    place: "front",
    d: [65, 65, 110],
    r: [
      [40, 90],
      [40, 90],
      [60, 140],
    ],
    two: "wd",
    one: "h",
  },
  bench: {
    place: "front",
    d: [110, 38, 45],
    r: [
      [40, 200],
      [25, 60],
      [30, 90],
    ],
    two: "wh",
    one: "w",
    hosts: ["bed"],
  },
  "shoe-storage": {
    place: "wall",
    d: [80, 30, 90],
    r: [
      [40, 160],
      [15, 50],
      [15, 190],
    ],
    two: "wh",
    one: "w",
  },
  "coat-rack": {
    place: "corner",
    d: [50, 50, 175],
    r: [
      [25, 180],
      [25, 60],
      [100, 200],
    ],
    two: "wh",
    one: "h",
  },
  "dining-table": {
    place: "center",
    d: [140, 85, 74],
    r: [
      [50, 260],
      [45, 120],
      [65, 110],
    ],
    two: "wd",
    one: "w",
  },
  "dining-chair": {
    place: "front",
    d: [45, 50, 85],
    r: [
      [30, 70],
      [30, 70],
      [45, 110],
    ],
    two: "wd",
    one: "h",
    hosts: ["dining-table"],
  },
  bar: {
    place: "center",
    d: [120, 60, 90],
    r: [
      [60, 200],
      [40, 100],
      [85, 110],
    ],
    two: "wd",
    one: "w",
  },
  "bar-stool": {
    place: "front",
    d: [42, 42, 90],
    r: [
      [30, 60],
      [30, 60],
      [60, 110],
    ],
    two: "wd",
    one: "h",
    hosts: ["bar"],
  },
  vanity: {
    place: "wall",
    d: [80, 48, 85],
    r: [
      [40, 180],
      [30, 60],
      [40, 110],
    ],
    two: "wh",
    one: "w",
  },
  mirror: {
    place: "wallMount",
    d: [60, 4, 80],
    r: [
      [20, 140],
      [3, 15],
      [20, 120],
    ],
    two: "wh",
    one: "w",
    hosts: ["vanity"],
  },
  "bath-storage": {
    place: "wallMount",
    d: [40, 15, 70],
    r: [
      [20, 100],
      [10, 40],
      [30, 120],
    ],
    two: "wh",
    one: "w",
    hosts: ["toilet", "vanity"],
  },
  "upper-cabinet": {
    place: "wallMount",
    d: [80, 37, 60],
    r: [
      [30, 160],
      [20, 45],
      [20, 100],
    ],
    two: "wh",
    one: "w",
    hosts: ["counter", "sink", "fridge"],
  },
  counter: {
    place: "wall",
    d: [80, 62, 88],
    r: [
      [30, 160],
      [40, 70],
      [70, 100],
    ],
    two: "wh",
    one: "w",
  },
  sink: {
    place: "wall",
    d: [80, 62, 88],
    r: [
      [40, 160],
      [50, 70],
      [80, 100],
    ],
    two: "wd",
    one: "w",
  },
  fridge: {
    place: "wall",
    d: [76, 75, 180],
    r: [
      [50, 100],
      [55, 90],
      [80, 200],
    ],
    two: "wh",
    one: "w",
  },
  stove: {
    place: "wall",
    d: [76, 70, 90],
    r: [
      [55, 100],
      [55, 80],
      [80, 100],
    ],
    two: "wd",
    one: "w",
  },
  hood: {
    place: "wallMount",
    d: [76, 50, 50],
    r: [
      [50, 100],
      [30, 60],
      [15, 90],
    ],
    two: "wh",
    one: "w",
    hosts: ["stove"],
  },
  appliance: {
    place: "surface",
    d: [76, 40, 42],
    r: [
      [30, 80],
      [25, 50],
      [20, 50],
    ],
    two: "wh",
    one: "w",
    hosts: ["counter", "sink"],
  },
  bin: {
    place: "corner",
    d: [35, 30, 60],
    r: [
      [15, 70],
      [15, 60],
      [15, 90],
    ],
    two: "wh",
    one: "h",
  },
  laundry: {
    place: "corner",
    d: [45, 35, 60],
    r: [
      [25, 120],
      [20, 70],
      [25, 120],
    ],
    two: "wh",
    one: "h",
  },
}

const PRIMARY_GROUP = {
  sofa: "fabric",
  armchair: "fabric",
  ottoman: "fabric",
  "desk-chair": "fabric",
  bench: "fabric",
  rug: "fabric",
  "lamp-floor": "metal",
  "lamp-table": "metal",
  "lamp-ceiling": "metal",
  "lamp-wall": "metal",
  bin: "metal",
  fridge: "metal",
  stove: "metal",
  hood: "metal",
  appliance: "metal",
  sink: "metal",
  audio: "metal",
}

const hash = (s) => [...s].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7)

function modelFor(p, [w, d, h]) {
  const t = `${p.typeName} ${p.imageAlt ?? ""}`.toLowerCase()
  const pick = (list) => list[hash(p.id) % list.length]
  switch (p.category) {
    case "sofa":
      if (/corner|u-shaped/.test(t) || (d > 200 && w > 200))
        return "loungeSofaCorner"
      if (/chaise/.test(t) || d > 130) return "loungeSofaLong"
      return pick(["loungeSofa", "loungeDesignSofa"])
    case "lounger":
      return "loungeChairRelax"
    case "armchair":
      if (/recliner|rocking|high.?back/.test(t)) return "loungeChairRelax"
      return pick(["loungeChair", "loungeDesignChair"])
    case "ottoman":
      return "loungeSofaOttoman"
    case "coffee-table":
      if (/glass/.test(t))
        return Math.abs(w - d) < 15
          ? "tableCoffeeGlassSquare"
          : "tableCoffeeGlass"
      return Math.abs(w - d) < 15 ? "tableCoffeeSquare" : "tableCoffee"
    case "side-table":
      return /drawer/.test(t) ? "sideTableDrawers" : "sideTable"
    case "media":
      return /door|drawer/.test(t)
        ? "cabinetTelevisionDoors"
        : "cabinetTelevision"
    case "sideboard":
      return "cabinetTelevisionDoors"
    case "shelving":
      if (/door|cabinet/.test(t))
        return w > 110 ? "bookcaseClosedWide" : "bookcaseClosedDoors"
      return h < 110 ? "bookcaseOpenLow" : "bookcaseOpen"
    case "wardrobe":
      return w > 110 ? "bookcaseClosedWide" : "bookcaseClosedDoors"
    case "dresser":
      return h > 100 ? "bookcaseClosed" : "sideTableDrawers"
    case "lamp-floor":
      return /arc|reading|uplighter/.test(t)
        ? "lampSquareFloor"
        : pick(["lampRoundFloor", "lampSquareFloor"])
    case "lamp-table":
      return pick(["lampRoundTable", "lampSquareTable"])
    case "lamp-ceiling":
      return "lampSquareCeiling"
    case "lamp-wall":
      return "lampWall"
    case "rug":
      if (/door mat/.test(t)) return "rugDoormat"
      if (/round/.test(t)) return "rugRound"
      return Math.abs(w - d) < 10
        ? "rugSquare"
        : pick(["rugRectangle", "rugRounded"])
    case "plant":
      return h < 40
        ? pick(["plantSmall1", "plantSmall2", "plantSmall3"])
        : "pottedPlant"
    case "decor":
      return /vase/.test(t) ? "plantSmall2" : "books"
    case "audio":
      return h > 60 ? "speaker" : "speakerSmall"
    case "bed":
      return /bunk|loft/.test(t)
        ? "bedBunk"
        : w < 120
          ? "bedSingle"
          : "bedDouble"
    case "crib":
      return "bedSingle"
    case "nightstand":
      return /shelf|open/.test(t) ? "cabinetBedDrawerTable" : "cabinetBedDrawer"
    case "desk":
      return /corner|l-shaped/.test(t) ? "deskCorner" : "desk"
    case "desk-chair":
      return "chairDesk"
    case "bench":
      return h < 50 ? "benchCushionLow" : "benchCushion"
    case "shoe-storage":
      return /rack|open/.test(t) ? "bookcaseOpenLow" : "cabinetBedDrawer"
    case "coat-rack":
      return "coatRackStanding"
    case "dining-table":
      if (/round/.test(t)) return "tableRound"
      return /glass/.test(t) ? "tableGlass" : "table"
    case "dining-chair":
      return pick([
        "chair",
        "chairCushion",
        "chairModernCushion",
        "chairModernFrameCushion",
        "chairRounded",
      ])
    case "bar":
      return "kitchenBar"
    case "bar-stool":
      return pick(["stoolBar", "stoolBarSquare"])
    case "vanity":
      return /drawer/.test(t) ? "bathroomCabinetDrawer" : "bathroomSinkSquare"
    case "mirror":
      return "bathroomMirror"
    case "bath-storage":
      return "bathroomCabinet"
    case "upper-cabinet":
      return w > 70 ? "kitchenCabinetUpperDouble" : "kitchenCabinetUpper"
    case "counter":
      return "kitchenCabinetDrawer"
    case "sink":
      return "kitchenSink"
    case "fridge":
      return w > 85 ? "kitchenFridgeLarge" : "kitchenFridge"
    case "stove":
      return "kitchenStoveElectric"
    case "hood":
      return "hoodModern"
    case "appliance":
      return "kitchenMicrowave"
    case "bin":
      return "trashcan"
    case "laundry":
      return "trashcan"
  }
  throw new Error(`no model for ${p.category}`)
}

const clamp = (v, [a, b]) => Math.min(b, Math.max(a, v))

function dimsOf(p, pip) {
  const s = SPEC[p.category]
  let [w, d, h] = [null, null, null]
  const m = parseMeasure(p.measure)
  if (m?.bed) {
    w = m.bed[0] + 12
    d = m.bed[1] + 14
  } else if (m?.parts) {
    const v = m.parts
    if (v.length >= 3) [w, d, h] = v
    else if (v.length === 2) {
      if (s.two === "wd") [w, d] = v
      else [w, h] = v
    } else if (s.one === "h") h = v[0]
    else w = v[0]
  }
  if (pip) {
    const cm = Object.fromEntries(
      Object.entries(pip).map(([k, v]) => [k, toCm(v)])
    )
    const long = ["bed", "crib"].includes(p.category)
    if (cm.Width) w = long ? cm.Width : (w ?? cm.Width)
    if (cm.Length) {
      if (long) d = cm.Length
      else w = Math.max(w ?? 0, cm.Length)
    }
    if (cm.Length && cm.Width && !long) d ??= cm.Width
    if (cm.Depth) d ??= cm.Depth
    if (cm.Height || cm["Max. height"]) h ??= cm.Height || cm["Max. height"]
    const dia = cm.Diameter || cm["Shade diameter"]
    if (dia) {
      w ??= dia
      d ??= dia
    }
  }
  if (
    [
      "lamp-table",
      "lamp-floor",
      "lamp-ceiling",
      "plant",
      "decor",
      "bin",
      "laundry",
      "coat-rack",
      "audio",
      "bar-stool",
    ].includes(p.category) &&
    w &&
    !d
  )
    d = w
  if (p.category === "sofa") {
    const kind = p.typeName.toLowerCase()
    if (/corner|u-shaped/.test(kind)) {
      w = Math.max(w ?? 0, 250)
      if (!d || d < 150) d = Math.min(w, 280)
    } else if (/chaise/.test(kind) && d && d < 130) d = 160
  }
  w ??= s.d[0]
  d ??= s.d[1]
  h ??= s.d[2]
  return [clamp(w, s.r[0]), clamp(d, s.r[1]), clamp(h, s.r[2])].map((v) =>
    Math.round(v)
  )
}

const STYLE_WORDS = {
  scandinavian:
    /\b(white|birch|oak|light|pine|beige|ash|natural|off-white|light gray|wool|scandinavian|nordic|cozy|hygge)\b/g,
  japandi:
    /\b(bamboo|low|natural|linen|rattan|paper|calm|dark brown|black-brown|minimalist|minimal|japanese|serene|simple)\b/g,
  modern:
    /\b(black|glass|gray|grey|anthracite|high-gloss|chrome|geometric|lacquered|contemporary)\b/g,
  industrial:
    /\b(black|metal|steel|dark|anthracite|wire|leather|iron|galvanized|concrete|rustic)\b/g,
  bohemian:
    /\b(rattan|bamboo|jute|pattern|patterned|green|multicolor|woven|velvet|terracotta|handmade|boho|seagrass|floral|yellow|orange|pink)\b/g,
  classic:
    /\b(brown|dark brown|walnut|velvet|wingback|leather|tufted|high.back|rolled arms|traditional|classic|antique|elegant|mahogany)\b/g,
}

const MATERIAL_WORDS = [
  "solid oak",
  "oak veneer",
  "oak",
  "birch",
  "pine",
  "walnut",
  "beech",
  "ash",
  "acacia",
  "bamboo",
  "rattan",
  "steel",
  "metal",
  "aluminum",
  "glass",
  "velvet",
  "linen",
  "cotton",
  "wool",
  "leather",
  "boucle",
  "marble",
  "ceramic",
  "jute",
  "seagrass",
  "polyester",
  "plastic",
  "fabric",
  "paper",
  "stoneware",
]

function describe(p) {
  const text =
    `${p.typeName} ${p.design ?? ""} ${p.imageAlt ?? ""} ${p.contextAlt ?? ""} ${(p.colorNames ?? []).join(" ")}`.toLowerCase()
  const scores = Object.entries(STYLE_WORDS)
    .map(([s, re]) => [s, (text.match(re) ?? []).length])
    .sort((a, b) => b[1] - a[1])
  const top = scores[0][1]
  const styles = scores
    .filter(([, n]) => n > 0 && n >= top - 1)
    .slice(0, 3)
    .map(([s]) => s)
  if (!styles.length) styles.push("scandinavian", "modern")
  const materials = MATERIAL_WORDS.filter((m) => text.includes(m))
    .filter((m, i, all) => !all.some((o) => o !== m && o.includes(m)))
    .slice(0, 3)
  const alt = (p.imageAlt ?? "")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/\.?$/, ".")
  const description = `${p.name} ${p.typeName.toLowerCase()}${p.design ? `, ${p.design.toLowerCase()}` : ""}. ${alt}`
  return { styles, materials, description }
}

const GROUP_OF = {
  wood: "wood",
  woodDark: "wood",
  carpet: "fabric",
  carpetDarker: "fabric",
  carpetBlue: "fabric",
  carpetWhite: "linen",
  metal: "metal",
  metalDark: "metal",
  metalMedium: "metal",
  metalLight: "metal",
  _defaultMat: "metal",
}
const FACTOR = {
  woodDark: 0.76,
  carpetDarker: 0.66,
  metalDark: 0.6,
  metalMedium: 0.8,
}
const VARS = {
  wood: ["--wood", "#d9935b", 1],
  woodDark: ["--wood", "#d9935b", 0.76],
  carpet: ["--fabric", "#e0625a", 1],
  carpetDarker: ["--fabric", "#e0625a", 0.66],
  carpetBlue: ["--accent", "#5b84dd", 1],
  carpetWhite: ["--linen", "#f6f4ee", 1],
}

const toRgb = (hex) =>
  [0, 2, 4].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
const toHex = (c, s) =>
  "#" +
  c
    .map((v) =>
      Math.round(Math.min(1, Math.max(0, v * s)) * 255)
        .toString(16)
        .padStart(2, "0")
    )
    .join("")

function soften(hex) {
  const [r, g, b] = toRgb(hex)
  const l = (r + g + b) / 3
  if (l < 0.12) return [0.2, 0.19, 0.18]
  if (l > 0.97) return [0.95, 0.94, 0.92]
  return [r, g, b]
}

function groupAreas(model) {
  const areas = {}
  for (const t of model.tris) {
    const g = GROUP_OF[t.mat]
    if (!g) continue
    const [a, b, c] = t.v.map((i) => model.verts[i])
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]]
    const v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]
    const n = [
      u[1] * v[2] - u[2] * v[1],
      u[2] * v[0] - u[0] * v[2],
      u[0] * v[1] - u[1] * v[0],
    ]
    areas[g] = (areas[g] ?? 0) + Math.hypot(...n)
  }
  return areas
}

const NAMED = [
  ["white stained oak", "e6d8bf"],
  ["black-brown", "3b2f2a"],
  ["dark brown", "4b3326"],
  ["light brown", "a87b55"],
  ["off-white", "efebe1"],
  ["light beige", "ece2cf"],
  ["dark beige", "bfa98a"],
  ["light gray", "cfcecb"],
  ["light grey", "cfcecb"],
  ["dark gray", "4d4d4d"],
  ["dark grey", "4d4d4d"],
  ["dark green", "3e5a43"],
  ["light green", "a9c19a"],
  ["dark blue", "2f3f5f"],
  ["light blue", "a9c3d9"],
  ["anthracite", "3f4145"],
  ["walnut", "6b4a33"],
  ["acacia", "8a5a35"],
  ["oak", "c9a27a"],
  ["birch", "dcc6a2"],
  ["pine", "d6ad72"],
  ["beech", "d8b48b"],
  ["bamboo", "c9a46b"],
  ["rattan", "c49a5b"],
  ["white", "f4f2ed"],
  ["black", "2b2a29"],
  ["gray", "949494"],
  ["grey", "949494"],
  ["beige", "e1d3b8"],
  ["brown", "7a5236"],
  ["green", "5d7d4f"],
  ["blue", "4f6d8f"],
  ["yellow", "e2b93b"],
  ["pink", "e4a9a9"],
  ["red", "b5413a"],
  ["orange", "d9813f"],
  ["turquoise", "4aa3a0"],
  ["terracotta", "b9643f"],
  ["gold", "c9a15d"],
  ["brass", "b8954f"],
  ["silver", "c4c6c8"],
  ["natural", "d8c3a0"],
]

function namedColors(text) {
  const hits = []
  let rest = ` ${(text ?? "").toLowerCase()} `
  for (const [name, hex] of NAMED) {
    const i = rest.search(new RegExp(`[^a-z-]${name}[^a-z]`))
    if (i < 0) continue
    hits.push([i, hex])
    rest =
      rest.slice(0, i + 1) +
      " ".repeat(name.length) +
      rest.slice(i + 1 + name.length)
  }
  return hits.sort((a, b) => a[0] - b[0]).map(([, hex]) => hex)
}

function colorPlan(p, model) {
  const areas = groupAreas(model)
  const present = Object.keys(areas).sort((a, b) => areas[b] - areas[a])
  const want = PRIMARY_GROUP[p.category] ?? "wood"
  const order = [want, ...present.filter((g) => g !== want)].filter(
    (g) => g in areas
  )
  const colors = (p.colors ?? [])
    .map((c) => c.replace("#", ""))
    .filter((c) => /^[0-9a-f]{6}$/i.test(c))
  const plan = {}
  colors.slice(0, 2).forEach((c, i) => {
    if (order[i]) plan[order[i]] = soften(c)
  })
  return plan
}

function resolver(plan) {
  return (mat, shade, kd) => {
    const s = Math.round(shade * 30) / 30
    if (mat === "lamp")
      return `style="fill:var(--lamp,#ffe9a0);stroke:var(--lamp,#ffe9a0)"`
    const g = GROUP_OF[mat]
    if (g && plan[g]) {
      const c = toHex(plan[g], s * (FACTOR[mat] ?? 1))
      return `fill="${c}" stroke="${c}"`
    }
    const v = VARS[mat]
    if (v) {
      const pct = Math.round((shade * v[2] * 100) / 3) * 3
      const color = `color-mix(in srgb,var(${v[0]},${v[1]}) ${pct}%,#000)`
      return `style="fill:${color};stroke:${color}"`
    }
    const c = toHex(kd, s)
    return `fill="${c}" stroke="${c}"${mat === "glass" ? ' fill-opacity=".82"' : ""}`
  }
}

const cache = new Map()
function base(name) {
  if (!cache.has(name))
    cache.set(name, transformModel(loadModel(DIR, name), 180))
  return cache.get(name)
}

function scaled(name, [w, d, h]) {
  const m = base(name)
  const k = [
    w / UNIT_CM / m.size[0],
    h / UNIT_CM / m.size[1],
    d / UNIT_CM / m.size[2],
  ]
  return {
    ...m,
    verts: m.verts.map((v) => [v[0] * k[0], v[1] * k[1], v[2] * k[2]]),
  }
}

function build(p) {
  const model = modelFor(p, p.dims)
  const m = scaled(model, p.dims)
  const resolve = resolver(colorPlan(p, m))
  const sprites = {}
  const symbols = []
  for (const [variant, rot] of Object.entries(ALL_VARIANTS)) {
    const t = transformModel(m, rot - 180)
    const r = renderModel(t, resolve, 0.55)
    sprites[variant] = {
      viewBox: r.viewBox,
      size: t.size.map((v) => Math.round(v * 1000) / 1000),
    }
    symbols.push(
      `<symbol id="${p.sprite}-${variant}" viewBox="${r.viewBox.join(" ")}" overflow="visible" stroke-width=".7" stroke-linejoin="round">${r.paths.map((x) => `<path ${x.cls} d="${x.d}"/>`).join("")}</symbol>`
    )
  }
  writeFileSync(
    `public/ikea/${p.sprite}.svg`,
    `<svg xmlns="http://www.w3.org/2000/svg">${symbols.join("")}</svg>`
  )
  return { model, sprites }
}

if (isMainThread) {
  const selected = JSON.parse(readFileSync("data/ikea/selected.json", "utf8"))
  const pips = JSON.parse(readFileSync("data/ikea/dims.json", "utf8"))
  const limit = Number(process.argv[2]) || Infinity
  const products = selected.slice(0, limit).map((p) => {
    const s = SPEC[p.category]
    const { styles, materials, description } = describe(p)
    return {
      id: `ikea-${p.id}`,
      sprite: `ikea-${p.id}`,
      outdoor: p.outdoor || undefined,
      name: p.name,
      type: p.typeName,
      maker: "IKEA",
      category: p.category,
      placement: s.place,
      hosts: s.hosts,
      styles,
      price: p.price,
      materials,
      description,
      url: p.url,
      image: p.image,
      colors: (namedColors(p.design).length
        ? namedColors(p.design)
        : (p.colors ?? [])
      ).map((c) => `#${c.toLowerCase()}`),
      rating: p.rating ? { value: p.rating, count: p.ratingCount } : undefined,
      dims: dimsOf(p, pips[p.id]),
    }
  })
  rmSync("public/ikea", { recursive: true, force: true })
  mkdirSync("public/ikea", { recursive: true })
  const started = Date.now()
  const threads = Math.max(1, Math.min(cpus().length - 1, 10))
  const chunks = Array.from({ length: threads }, (_, i) =>
    products.filter((_, j) => j % threads === i)
  )
  const results = await Promise.all(
    chunks.map(
      (chunk) =>
        new Promise((resolve, reject) => {
          const w = new Worker(new URL(import.meta.url), { workerData: chunk })
          w.on("message", resolve)
          w.on("error", reject)
        })
    )
  )
  const built = new Map(results.flat().map((r) => [r.id, r]))
  const catalog = products.map((p) => {
    const [w, d, h] = p.dims
    const { model, sprites } = built.get(p.id)
    return { ...p, dims: { w, d, h }, model, sprites }
  })
  writeFileSync("data/ikea/catalog.json", JSON.stringify(catalog))
  writeFileSync(
    "lib/ikea-stats.json",
    JSON.stringify({
      products: catalog.length,
      categories: new Set(catalog.map((p) => p.category)).size,
    })
  )
  console.log(
    `built ${catalog.length} products in ${((Date.now() - started) / 1000).toFixed(1)}s`
  )
} else {
  const out = []
  for (const p of workerData) {
    const { model, sprites } = build({
      ...p,
      imageAlt: p.description,
      typeName: p.type,
    })
    out.push({ id: p.id, model, sprites })
  }
  parentPort.postMessage(out)
}
