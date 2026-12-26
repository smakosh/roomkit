import type { Entry, Item } from "./specs"

type Named = Pick<Item, "name" | "typeName">
type Patch = (s: Entry, p: Named) => Entry

const on =
  <F extends Entry["family"]>(
    family: F,
    patch: (s: Extract<Entry, { family: F }>, p: Named) => object
  ): Patch =>
  (s, p) =>
    s.family === family
      ? ({ ...s, ...patch(s as Extract<Entry, { family: F }>, p) } as Entry)
      : s

const wood = (s: Entry): [string, "wood"] => [
  Object.values(s.mats).find(([, k]) => k === "wood")?.[0] ?? "#d9b98a",
  "wood",
]

const pouf = (legs: number, look: "wood" | "metal", ring = false): Patch =>
  on("soft", (s) => ({
    legs,
    ring,
    mats: {
      ...s.mats,
      legs: s.mats.legs ?? (look === "wood" ? wood(s) : ["#1f1f21", "metal"]),
    },
  }))

function kallaxDesk(s: Entry, p: Named): Entry {
  if (s.family !== "case" && s.family !== "table") return s
  const dark = /black/i.test(`${(p as Item).design ?? ""}`)
  const body: [string, "paint" | "wood"] = dark
    ? ["#35291f", "wood"]
    : ["#f5f4f1", "paint"]
  return {
    family: "case",
    frame: "panel",
    panel: 3.8,
    base: { type: "floor", height: 0 },
    split: "rows",
    back: false,
    groups: Array.from({ length: 4 }, () => ({
      size: 1,
      cells: Array.from({ length: 4 }, () => ({
        size: 1,
        type: "open" as const,
        n: 0,
      })),
    })),
    extras: ["desk"],
    mats: { body, legs: [dark ? "#1d1d1f" : "#f0f0ee", "metal"] },
  }
}

const slide: Patch = on("case", (s) => {
  const cells = s.groups.flatMap((g) => g.cells)
  const door =
    cells.find((c) => c.type === "slide") ??
    cells.find((c) => ["door", "doors", "glass", "panel"].includes(c.type))
  if (!door) return {}
  return {
    split: "cols",
    fronts: "overlay",
    groups: [{ size: 1, cells: [{ ...door, size: 1, type: "slide", n: 2 }] }],
  }
})

export const HOUSE: [match: RegExp, patch: Patch][] = [
  [/^KALLAX \/ .*Workstation/, kallaxDesk],
  [
    /^(PAX|HASVIK|SKYTTA|HAUGA|ANKARUDDEN|TROTTEN|GALANT).*sliding door/i,
    slide,
  ],
  [
    /^OLSERÖD/,
    on("table", () => ({
      legs: { type: "c-frame", width: 2.4 },
      shelves: 0,
      drawers: 0,
    })),
  ],
  [
    /^KOMPISHÄNG/,
    on("table", (s) => ({
      legs: { ...s.legs, type: "ring", inset: 3 },
      stretcher: "none",
    })),
  ],
  [
    /^BORGEBY/,
    on("table", () => ({
      rim: 4.5,
      shelves: 1,
      legs: { type: "corner", shape: "square", width: 4.4, inset: 0 },
    })),
  ],
  [
    /^FRÖTORP Coffee/,
    on("table", () => ({
      legs: { type: "corner", shape: "square", width: 2.6 },
      shelves: 1,
      stretcher: "none",
    })),
  ],
  [
    /^ROSENTORP/,
    on("table", (s) =>
      s.legs.type === "corner" || s.legs.type === "splay"
        ? {}
        : { top: { ...s.top, shape: "oval", seams: 1 } }
    ),
  ],
  [
    /^PINNTORP/,
    on("table", (s) => ({
      legs: { type: "corner", shape: "square", width: 5, inset: 3 },
      apron: 8,
      top: { ...s.top, seams: 0 },
    })),
  ],
  [/^FÖRLUNDA/, pouf(13, "wood")],
  [/^STOCKHOLM 2025 Pouf/, pouf(11, "wood")],
  [/^EMMISLÖV/, pouf(17, "metal", true)],
  [/^MÖRTFORS/, pouf(27, "metal")],
  [/^GAMLEHULT/, pouf(11, "metal")],
  [
    /^(NÄMMARÖ|JOLPEN|BONDHOLMEN|ÄPPLARÖ|RUNNEN)/,
    on("sofa", (s) => (s.exposed ? { slats: "h" } : {})),
  ],
  [
    /^(TOSSBERG|GRÖNSTA|SKARPÖ|AGEN|BINGSTA|ULVEVÄR|MATTLAN|FANBYN .*armrest)/,
    on("chair", (s) => ({ arms: "shell", back: { ...s.back, type: "shell" } })),
  ],
  [
    /^(KRYLBO|SANDSBERG|GÄVLE|YNGVAR|LINNEBÄCK)/,
    on("chair", (s) => ({
      back: { ...s.back, start: Math.min(s.back.start ?? 6, 9) },
    })),
  ],
  [
    /^(ORRSJÖN|BACKSJÖN|SKATSJÖN)|\/ (ORRSJÖN|BACKSJÖN|SKATSJÖN)/,
    on("case", (s) => ({
      extras: s.extras?.map((x) =>
        x === "bowl"
          ? "bowl-rect"
          : x === "bowl-double"
            ? "bowl-rect-double"
            : x
      ),
    })),
  ],
  [
    / \/ .*Wall shelf|^(TORNVIKEN|BURHULT|DIKESSKRÄPPA) .*Wall shelf/,
    on("wall-shelf", (s) => (s.kind === "board" ? { kind: "bracket" } : {})),
  ],
  [
    /^(OMAR|BAGGEBO|INVALLNING|LÄCKÖ Shelving)/,
    on("case", (s) =>
      s.frame && s.frame !== "panel"
        ? { extras: [...(s.extras ?? []), "wire"] }
        : {}
    ),
  ],
  [
    /^SAMLA/,
    (s) => ({
      ...s,
      mats: {
        ...s.mats,
        body: ["#e3ecef", "frosted"],
        second: ["#dfe8eb", "frosted"],
      },
    }),
  ],
  [/Umbrella(?!.*with base)/, on("soft", () => ({ bare: true }))],
  [
    /^BEKVÄM Step stool/,
    (s, p) => ({
      family: "rack",
      kind: "steps",
      tiers: /24 3|63 cm/.test((p as Item).measure ?? "") ? 3 : 2,
      mats: { body: Object.values(s.mats)[0], shelf: Object.values(s.mats)[0] },
    }),
  ],
  [
    /^TERTIAL/,
    on("lamp", () => ({
      mount: "clamp",
      base: { type: "block", width: 6, height: 5 },
      stem: { type: "arm", width: 1.6 },
      shade: { type: "bell", width: 17, height: 16 },
      size: { w: 58, d: 17, h: 60 },
    })),
  ],
  [
    /^(SKURUP|RANARP|ISNÅLEN|ANKARSPEL|SVALLET|FORSÅ|HEKTAR|NYMÅNE) .*(work|reading) lamp/i,
    on("lamp", (s) => ({ stem: { type: "arm", width: s.stem.width ?? 1.6 } })),
  ],
  [
    /^STRANDAD/,
    on("lamp", (s) => ({
      base: { ...s.base, type: "frame" },
      shade: { ...s.shade, type: "cylinder", height: 24 },
    })),
  ],
  [
    /^SOLKLINT Table/,
    on("lamp", () => ({
      base: { type: "block", width: 11, height: 10 },
      stem: { type: "none" },
      shade: { type: "cylinder", width: 15, height: 18 },
    })),
  ],
  [/^BARLAST/, on("lamp", (s) => ({ base: { ...s.base, type: "cross" } }))],
]

export const STRAY = new RegExp(
  [
    "separator|chandelier candle|desk pad|desk divider|desk top$|desk lamp|bed pocket| cvr ",
    "wreath|Drying rack|Collage frame|Wall decoration|Decoration|laundry bag|book display",
    "Desk and storage combinati",
    "^(KNALLA|KUSTFYR|VINTERFINT|HÖSTAGILLE|STRÅLA|SÄVSPARV|TJÄRLEK|SILVERFASAN|FRÖVÄXT|ÄRTBUSKE)",
    "^(RÄFFELBJÖRK|SNÖDUVA|SILVERPÅRON|KULTURELL|VISSLAÅN|RULLEBÖR|UPPLYST|AFTONSPARV|VARMBLIXT)",
    "^(SOLVINDEN|FLASKPOST|BÄCKFRANE|LEDSJÖ|KABOMBA|MARKFROST|SOLBO|SOLSKUR|HOLMÖARNA|TRENSUM)",
    "^(GODTAGBAR|TURTURDUVA|VARPTROSS|FÖRLIG|RORKULT|PILSKOTT|FELSISK|BACKSTÖRN|AKTERSPRING)",
    "^(KRANBALK|VINDKAST|KRÖNIKÖR|UPPFÖRA|BROGRUND Corner|LUSTIGT Wall|SKOMAKARE|SOLKLINT Pendant)",
    "^GREJSIMOJS .*(lamp|speaker|Pouf|stool|stand)|^KONSTRUNDA (Decoration|Vase|Candle)",
    "^STOCKHOLM 2025 Candle|^BOASTAD TV storage|^BILLY / EKET|^IKEA PS 1995|^BLOMPRAKT|^VAPPEBY",
  ].join("|"),
  "i"
)

export function house(p: Named, spec: Entry): Entry {
  const label = `${p.name} ${p.typeName}`
  return HOUSE.reduce(
    (s, [match, patch]) => (match.test(label) ? patch(s, p) : s),
    spec
  )
}
