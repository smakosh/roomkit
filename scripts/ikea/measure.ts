import type { Category, Placement } from "../../lib/types"
import { parseMeasure, toCm } from "./taxonomy.mjs"

type Range = [number, number]
export interface Place {
  place: Placement
  size: [w: number, d: number, h: number]
  range: [Range, Range, Range]
  two: "wd" | "wh"
  one: "w" | "h"
  hosts?: Category[]
}

const p = (
  place: Placement,
  size: Place["size"],
  range: Place["range"],
  two: Place["two"] = "wd",
  one: Place["one"] = "w",
  hosts?: Category[]
): Place => ({ place, size, range, two, one, hosts })

const SHELVES: Category[] = [
  "side-table",
  "nightstand",
  "coffee-table",
  "sideboard",
  "media",
  "desk",
  "dresser",
  "shelving",
]

export const PLACES: Record<string, Place> = {
  lounger: p(
    "center",
    [70, 200, 90],
    [
      [50, 130],
      [120, 230],
      [30, 140],
    ]
  ),
  sofa: p(
    "wall",
    [210, 90, 82],
    [
      [110, 420],
      [65, 330],
      [55, 115],
    ]
  ),
  armchair: p(
    "corner",
    [80, 85, 90],
    [
      [42, 150],
      [50, 160],
      [50, 130],
    ],
    "wd",
    "h"
  ),
  ottoman: p(
    "center",
    [60, 60, 42],
    [
      [30, 150],
      [30, 110],
      [24, 60],
    ]
  ),
  "coffee-table": p(
    "center",
    [110, 60, 45],
    [
      [40, 180],
      [38, 130],
      [28, 62],
    ]
  ),
  "side-table": p(
    "wall",
    [50, 45, 55],
    [
      [24, 120],
      [22, 75],
      [32, 85],
    ]
  ),
  media: p(
    "wall",
    [150, 42, 55],
    [
      [50, 360],
      [20, 65],
      [28, 240],
    ],
    "wh"
  ),
  sideboard: p(
    "wall",
    [140, 45, 80],
    [
      [60, 260],
      [28, 62],
      [50, 130],
    ],
    "wh"
  ),
  shelving: p(
    "wall",
    [80, 35, 180],
    [
      [25, 420],
      [15, 70],
      [25, 260],
    ],
    "wh"
  ),
  wardrobe: p(
    "wall",
    [100, 58, 200],
    [
      [40, 400],
      [33, 75],
      [90, 250],
    ],
    "wh"
  ),
  dresser: p(
    "wall",
    [80, 48, 80],
    [
      [28, 210],
      [28, 65],
      [34, 160],
    ],
    "wh"
  ),
  "lamp-floor": p(
    "corner",
    [35, 35, 160],
    [
      [15, 120],
      [15, 120],
      [60, 220],
    ],
    "wh",
    "h"
  ),
  "lamp-table": p(
    "surface",
    [25, 25, 45],
    [
      [7, 70],
      [7, 60],
      [10, 85],
    ],
    "wh",
    "h",
    [
      "nightstand",
      "side-table",
      "desk",
      "dresser",
      "sideboard",
      "media",
      "shelving",
    ]
  ),
  "lamp-ceiling": p(
    "ceiling",
    [40, 40, 30],
    [
      [8, 130],
      [8, 100],
      [6, 120],
    ],
    "wh",
    "w"
  ),
  "lamp-wall": p(
    "wallMount",
    [20, 18, 25],
    [
      [6, 100],
      [6, 60],
      [6, 70],
    ],
    "wh",
    "h"
  ),
  rug: p(
    "center",
    [200, 140, 1.4],
    [
      [45, 400],
      [40, 300],
      [0.6, 4],
    ]
  ),
  plant: p(
    "corner",
    [40, 40, 90],
    [
      [8, 110],
      [8, 110],
      [10, 240],
    ],
    "wh",
    "h"
  ),
  decor: p(
    "surface",
    [15, 15, 25],
    [
      [4, 60],
      [4, 45],
      [4, 90],
    ],
    "wh",
    "h",
    SHELVES
  ),
  audio: p(
    "surface",
    [18, 12, 22],
    [
      [7, 110],
      [6, 40],
      [6, 60],
    ],
    "wh",
    "h",
    ["shelving", "sideboard", "media", "desk", "side-table", "dresser"]
  ),
  bed: p(
    "wall",
    [160, 210, 90],
    [
      [75, 225],
      [140, 235],
      [24, 240],
    ]
  ),
  crib: p(
    "wall",
    [74, 134, 85],
    [
      [60, 100],
      [115, 165],
      [70, 150],
    ]
  ),
  nightstand: p(
    "wall",
    [45, 38, 58],
    [
      [22, 80],
      [22, 55],
      [32, 90],
    ],
    "wh"
  ),
  desk: p(
    "wall",
    [120, 60, 75],
    [
      [60, 260],
      [38, 170],
      [60, 170],
    ]
  ),
  "desk-chair": p(
    "front",
    [65, 65, 110],
    [
      [45, 85],
      [45, 85],
      [70, 145],
    ],
    "wd",
    "h",
    ["desk"]
  ),
  bench: p(
    "front",
    [110, 38, 45],
    [
      [50, 200],
      [26, 60],
      [30, 110],
    ],
    "wh"
  ),
  "shoe-storage": p(
    "wall",
    [80, 30, 90],
    [
      [28, 170],
      [14, 45],
      [15, 200],
    ],
    "wh"
  ),
  "coat-rack": p(
    "corner",
    [50, 50, 175],
    [
      [25, 130],
      [20, 70],
      [90, 215],
    ],
    "wh",
    "h"
  ),
  "dining-table": p(
    "center",
    [140, 85, 74],
    [
      [45, 300],
      [45, 150],
      [40, 80],
    ]
  ),
  "dining-chair": p(
    "front",
    [45, 50, 85],
    [
      [26, 75],
      [26, 80],
      [40, 125],
    ],
    "wd",
    "h",
    ["dining-table"]
  ),
  bar: p(
    "center",
    [120, 60, 90],
    [
      [50, 240],
      [40, 110],
      [78, 125],
    ]
  ),
  "bar-stool": p(
    "front",
    [42, 42, 90],
    [
      [28, 60],
      [28, 65],
      [55, 125],
    ],
    "wd",
    "h",
    ["bar"]
  ),
  vanity: p(
    "wall",
    [80, 48, 85],
    [
      [35, 165],
      [24, 56],
      [55, 215],
    ],
    "wh"
  ),
  mirror: p(
    "wallMount",
    [60, 4, 80],
    [
      [20, 180],
      [1, 45],
      [20, 210],
    ],
    "wh",
    "w",
    ["vanity", "dresser", "shoe-storage", "side-table"]
  ),
  "bath-storage": p(
    "wallMount",
    [40, 15, 70],
    [
      [20, 140],
      [8, 45],
      [25, 210],
    ],
    "wh",
    "w",
    ["toilet", "vanity", "laundry"]
  ),
  "upper-cabinet": p(
    "wallMount",
    [80, 38, 76],
    [
      [28, 125],
      [30, 62],
      [36, 110],
    ],
    "wh",
    "w",
    ["counter", "sink", "stove"]
  ),
  counter: p(
    "wall",
    [80, 63, 91],
    [
      [28, 130],
      [36, 68],
      [88, 94],
    ],
    "wh"
  ),
  pantry: p(
    "wall",
    [60, 62, 220],
    [
      [38, 125],
      [36, 66],
      [140, 245],
    ],
    "wh"
  ),
  sink: p(
    "wall",
    [80, 63, 91],
    [
      [60, 125],
      [60, 66],
      [90, 92],
    ]
  ),
  fridge: p(
    "wall",
    [76, 75, 180],
    [
      [48, 95],
      [54, 90],
      [80, 185],
    ],
    "wh"
  ),
  stove: p(
    "wall",
    [76, 66, 91],
    [
      [60, 92],
      [60, 75],
      [88, 118],
    ]
  ),
  hood: p(
    "wallMount",
    [76, 50, 60],
    [
      [50, 92],
      [28, 65],
      [10, 110],
    ],
    "wh",
    "w",
    ["stove"]
  ),
  appliance: p(
    "surface",
    [52, 40, 32],
    [
      [42, 78],
      [30, 64],
      [24, 88],
    ],
    "wh",
    "w",
    ["counter", "sink"]
  ),
  bin: p(
    "corner",
    [35, 30, 60],
    [
      [18, 75],
      [18, 60],
      [20, 90],
    ],
    "wh",
    "h"
  ),
  laundry: p(
    "corner",
    [45, 35, 60],
    [
      [25, 200],
      [22, 80],
      [30, 180],
    ],
    "wh",
    "h"
  ),
  "wall-shelf": p(
    "wallMount",
    [80, 24, 20],
    [
      [20, 240],
      [6, 40],
      [2, 200],
    ],
    "wd",
    "w",
    ["desk", "sofa", "sideboard", "counter", "dresser"]
  ),
  "wall-art": p(
    "wallMount",
    [50, 3, 70],
    [
      [10, 200],
      [1, 12],
      [10, 160],
    ],
    "wh",
    "w",
    ["sofa", "bed", "sideboard", "dresser", "desk", "media"]
  ),
  curtain: p(
    "wallMount",
    [180, 12, 240],
    [
      [60, 320],
      [5, 14],
      [120, 270],
    ],
    "wh",
    "w"
  ),
  cushion: p(
    "surface",
    [50, 14, 50],
    [
      [30, 80],
      [10, 22],
      [28, 60],
    ],
    "wh",
    "w",
    ["sofa", "bed", "armchair", "bench"]
  ),
  stool: p(
    "center",
    [40, 40, 45],
    [
      [22, 62],
      [18, 62],
      [20, 82],
    ],
    "wh",
    "h"
  ),
  cart: p(
    "wall",
    [40, 45, 80],
    [
      [20, 130],
      [25, 65],
      [28, 120],
    ],
    "wh",
    "w"
  ),
  "high-chair": p(
    "front",
    [56, 60, 90],
    [
      [36, 68],
      [40, 75],
      [65, 115],
    ],
    "wh",
    "h",
    ["dining-table"]
  ),
  parasol: p(
    "center",
    [250, 250, 240],
    [
      [120, 400],
      [100, 400],
      [90, 280],
    ],
    "wh",
    "w"
  ),
  play: p(
    "wall",
    [72, 40, 100],
    [
      [14, 200],
      [10, 130],
      [8, 165],
    ],
    "wh",
    "w"
  ),
  grill: p(
    "wall",
    [120, 60, 110],
    [
      [40, 300],
      [40, 85],
      [70, 215],
    ],
    "wh",
    "w"
  ),
  basket: p(
    "corner",
    [35, 30, 28],
    [
      [14, 90],
      [12, 70],
      [8, 70],
    ],
    "wh",
    "w"
  ),
  "dressing-table": p(
    "wall",
    [110, 44, 90],
    [
      [60, 150],
      [36, 60],
      [70, 160],
    ],
    "wh",
    "w"
  ),
}

const NAMES = {
  width: [
    "Width",
    "Total width",
    "Frame, width",
    "Frame width",
    "Largeur",
    "Max. width",
    "sink cabinet width",
    "Module width",
    "Width of roller",
    "Width of blind",
  ],
  depth: [
    "Depth",
    "Total depth",
    "Depth, total",
    "Frame, depth",
    "Profondeur",
    "Max. depth",
    "System, depth",
    "Thickness",
  ],
  height: [
    "Height",
    "Total height",
    "Height, total",
    "Height including back cushions",
    "Frame, height",
    "Frame height",
    "Hauteur",
    "Max. height",
    "Height of plant",
    "Length of plant",
    "Height of artificial plant",
  ],
  length: [
    "Length",
    "Total length",
    "Max. length",
    "Longueur",
    "Length of roller",
    "Length of blind",
    "Drop",
  ],
  diameter: [
    "Diameter",
    "Shade diameter",
    "Diameter, total",
    "Total diameter",
    "Diam\u00e8tre",
    "Base diameter",
  ],
}

export interface Hints {
  seatH?: number
  seatW?: number
  seatD?: number
  armW?: number
  armH?: number
  backH?: number
  legH?: number
  headH?: number
  footH?: number
  railTop?: number
  shadeD?: number
  shadeH?: number
  baseD?: number
  potD?: number
  chaiseD?: number
  sideW?: number
  mainD?: number
}

const r = (v: number | null | undefined) =>
  v == null ? undefined : Math.round(v * 10) / 10

export function measuresOf(list: [string, string][]) {
  const cm = new Map<string, number>()
  for (const [name, value] of list) {
    const v = toCm(value)
    if (v && !cm.has(name)) cm.set(name, v)
  }
  const find = (names: string[]) => {
    for (const n of names) if (cm.has(n)) return cm.get(n)
    return undefined
  }
  const like = (re: RegExp) => {
    for (const [n, v] of cm) if (re.test(n)) return v
    return undefined
  }
  return { cm, find, like }
}

export function sizeOf(
  product: {
    category: string
    typeName: string
    measure?: string
    name: string
  },
  list: [string, string][]
): {
  dims: { w: number; d: number; h: number }
  guess: ("w" | "d" | "h")[]
  hints: Hints
} {
  const s = PLACES[product.category]
  const { cm, find, like } = measuresOf(list)
  const type = product.typeName.toLowerCase()
  let w = find(NAMES.width)
  let d = find(NAMES.depth)
  let h = find(NAMES.height)
  const length = find(NAMES.length)
  const round = find(NAMES.diameter)
  const c = product.category
  const m = parseMeasure(product.measure)
  if (["bed", "crib"].includes(c)) {
    const day = /day-?bed/.test(type)
    const wide = w
    const long = length ?? d
    if (day) [w, d] = [long ?? 196, cm.get("Width") ?? 105]
    else {
      w = wide ?? (m?.bed ? m.bed[0] + 12 : undefined)
      d = long ?? (m?.bed ? m.bed[1] + 12 : undefined)
    }
    h = cm.get("Headboard height") ?? h
  } else if (["rug"].includes(c)) {
    const a = length ?? round ?? w
    const b = round ?? w ?? d
    if (a && b) [w, d] = [Math.max(a, b), Math.min(a, b)]
    const pile = cm.get("Pile length") ?? cm.get("Thickness")
    h = pile ? Math.min(3, pile) : /high pile|sheepskin/.test(type) ? 2.6 : 1
  } else if (c === "curtain") {
    const panel = w ?? 145
    h = length ?? h
    w = /blind/.test(type) ? panel : Math.min(280, panel * 1.25)
    d = 12
  } else if (c === "cushion") {
    const side = length ?? w ?? 50
    const other = w ?? side
    ;[w, h, d] = [Math.max(side, other), Math.min(side, other), 14]
  } else if (["wall-art", "mirror"].includes(c)) {
    w = w ?? round ?? cm.get("Picture, width")
    h = h ?? round ?? length ?? cm.get("Picture, height")
    d = d ?? (c === "mirror" ? 3.4 : 2.4)
  } else if (["sink", "stove"].includes(c) && !/^range/.test(type)) {
    const cut = w ?? length ?? 56
    w = cut > 84 ? 100 : cut > 62 ? 80 : 60
    d = 63
    h = 91
  } else if (c === "counter") {
    h = 91
    d = (d ?? 60) + 3
  } else {
    if (length !== undefined) {
      if (w === undefined) w = length
      else if (d === undefined) {
        const [a, b] = [Math.max(length, w), Math.min(length, w)]
        w = a
        d = b
      } else w = Math.max(w, length)
    }
    if (round !== undefined) {
      const wide =
        cm.get("Shade diameter") && c.startsWith("lamp")
          ? Math.max(round, w ?? 0, cm.get("Base diameter") ?? 0)
          : round
      w ??= wide
      d ??= wide
    }
  }
  if (/^lamp-(table|floor|ceiling)$/.test(c)) {
    const across = Math.max(
      ...["Shade diameter", "Shade width", "Base diameter"].map(
        (n) => cm.get(n) ?? 0
      )
    )
    if (across) {
      w = Math.max(w ?? 0, across)
      if (d !== undefined && d < across) d = across
    }
  }
  if (c === "plant") {
    const pot =
      like(
        /diameter of (plant|flower) ?pot|pot diameter|inside diameter|max\. diameter flowerpot/i
      ) ?? round
    if (h && !/pot$|stand/.test(type)) {
      const span = Math.max((pot ?? 9) * 1.5, Math.min(100, h * 0.62))
      w = like(/spread|width of plant/i) ?? span
      d = w
    }
  }
  const v = m?.parts ?? []
  if (v.length >= 3) {
    w ??= v[0]
    d ??= v[1]
    h ??= v[2]
  } else if (v.length === 2) {
    w ??= v[0]
    if (s.two === "wd") d ??= v[1]
    else h ??= v[1]
  } else if (v.length === 1) {
    if (s.one === "h") h ??= v[0]
    else w ??= v[0]
  }
  if (
    w &&
    !d &&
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
      "stool",
      "basket",
      "ottoman",
      "coffee-table",
      "side-table",
    ].includes(c)
  )
    d = c === "coffee-table" ? Math.min(w, 60) : w
  if (d && !w) w = d
  if (c === "sofa") {
    const left = cm.get("Width left")
    const right = cm.get("Width right")
    if (left && right) [w, d] = [Math.max(left, right), Math.min(left, right)]
    const chaise = like(/chaise.*depth|depth.*chaise/i)
    if (/chaise/.test(type) && !(left && right))
      d = Math.max(d ?? 0, chaise ?? 158)
    if (/corner|u-shaped/.test(type) && (!d || d < 150))
      d = Math.min(w ?? 250, 250)
  }
  const guess = (["w", "d", "h"] as const).filter(
    (_, i) => [w, d, h][i] === undefined
  )
  const fit = (value: number | undefined, i: 0 | 1 | 2) =>
    Math.round(
      Math.min(s.range[i][1], Math.max(s.range[i][0], value ?? s.size[i])) * 10
    ) / 10
  const [W, D, H] = [fit(w, 0), fit(d, 1), fit(h, 2)]
  const range = (a: string, b: string) => {
    const [lo, hi] = [cm.get(a), cm.get(b)]
    return lo && hi ? (lo + hi) / 2 : (hi ?? lo)
  }
  return {
    dims: { w: W, d: D, h: H },
    guess,
    hints: {
      seatH: r(
        cm.get("Seat height") ?? range("Min. seat height", "Max. seat height")
      ),
      seatW: r(cm.get("Seat width")),
      seatD: r(cm.get("Seat depth")),
      armW: r(
        cm.get("Armrest width") ?? like(/armrest.*width|width.*armrest/i)
      ),
      armH: r(
        cm.get("Armrest height") ?? like(/armrest.*height|height.*armrest/i)
      ),
      backH: r(cm.get("Backrest height") ?? like(/height.*backrest/i)),
      legH: r(
        cm.get("Height under furniture") ??
          cm.get("Free height under bed") ??
          like(/leg height|height of leg|plinth height/i)
      ),
      headH: r(cm.get("Headboard height")),
      footH: r(cm.get("Footboard height")),
      railTop: r(
        cm.get("Bed height") ??
          like(/height.*(bed side|side rail)|side rail.*height/i)
      ),
      shadeD: r(cm.get("Shade diameter") ?? cm.get("Shade width")),
      shadeH: r(cm.get("Shade height") ?? cm.get("Height of shade")),
      baseD: r(cm.get("Base diameter")),
      potD: r(like(/diameter of (plant|flower) ?pot|pot diameter/i)),
      chaiseD: r(like(/chaise.*depth|depth.*chaise/i)),
      mainD: r(cm.get("Depth")),
    },
  }
}
