import { z } from "zod"

import { BED_KINDS, BOARDS } from "../../lib/model/bed"
import {
  BASES,
  CASE_EXTRAS,
  CELLS,
  FRONT_STYLES,
  HANDLES,
  LEG_SHAPES,
} from "../../lib/model/case"
import { BACKS, CHAIR_ARMS, CHAIR_LEGS, SEATS } from "../../lib/model/chair"
import type { Family, Spec } from "../../lib/model"
import {
  ARRANGE,
  LAMP_BASES,
  MOUNTS,
  SHADES,
  STEMS,
} from "../../lib/model/lamp"
import {
  APPLIANCES,
  BINS,
  DECOR,
  OUTLINES,
  PLAY,
  RACKS,
  RUG_PATTERNS,
  SOFTS,
  WALL_SHELVES,
} from "../../lib/model/misc"
import { PLANTS, POTS } from "../../lib/model/plant"
import {
  ARMS,
  SOFA_BACKS,
  SOFA_BASES,
  SOFA_LAYOUTS,
} from "../../lib/model/sofa"
import { STRETCHERS, TABLE_LEGS, TOPS } from "../../lib/model/table"
import { KINDS, LEAF_SHAPES } from "../../lib/model/types"

const num = (lo: number, hi: number) =>
  z.coerce
    .number()
    .catch(NaN)
    .transform((v) =>
      Number.isFinite(v)
        ? Math.round(Math.min(hi, Math.max(lo, v)) * 10) / 10
        : undefined
    )
const opt = (lo: number, hi: number) => num(lo, hi).optional()
const need = (lo: number, hi: number, fallback: number) =>
  num(lo, hi)
    .optional()
    .transform((v) => v ?? fallback)
const pick = <T extends readonly [string, ...string[]]>(
  list: T,
  fallback: T[number]
) => z.enum(list).catch(fallback as never)
const maybe = <T extends readonly [string, ...string[]]>(list: T) =>
  z.enum(list).optional().catch(undefined)
const flag = z.coerce
  .boolean()
  .optional()
  .transform((v) => v || undefined)

const mats = z
  .record(
    z.string(),
    z.union([
      z.tuple([z.string(), z.string()]),
      z
        .object({ color: z.string(), kind: z.string() })
        .transform((m): [string, string] => [m.color, m.kind]),
    ])
  )
  .transform((all) => {
    const out: Spec["mats"] = {}
    for (const [slot, [color, kind]] of Object.entries(all)) {
      const hex = /^#[0-9a-f]{6}$/i.test(color.trim())
        ? color.trim().toLowerCase()
        : null
      if (!hex) continue
      out[slot.toLowerCase()] = [
        hex,
        (KINDS as readonly string[]).includes(kind)
          ? (kind as (typeof KINDS)[number])
          : "paint",
      ]
    }
    return out
  })
  .refine((m) => Object.keys(m).length > 0, "mats needs at least one slot")

const cell = z.object({
  size: need(0.02, 400, 1),
  type: pick(CELLS, "open"),
  n: opt(0, 14),
  style: maybe(FRONT_STYLES),
  handle: maybe(HANDLES),
  hinge: z.enum(["l", "r"]).optional().catch(undefined),
  mat: z.string().optional().catch(undefined),
})
const groups = z
  .array(
    z.object({ size: need(0.02, 400, 1), cells: z.array(cell).min(1).max(16) })
  )
  .min(1)
  .max(16)

const shapes = {
  case: z.object({
    family: z.literal("case"),
    frame: maybe(["panel", "posts", "ladder"] as const),
    panel: opt(0.4, 7),
    base: z
      .object({
        type: pick(BASES, "floor"),
        height: need(0, 60, 0),
        shape: maybe(LEG_SHAPES),
      })
      .optional()
      .catch(undefined),
    top: z
      .object({ overhang: need(0, 8, 0), thickness: need(0.4, 14, 2) })
      .nullish()
      .transform((v) => v ?? undefined),
    posts: opt(0, 9),
    back: z.boolean().optional().catch(undefined),
    fronts: maybe(["overlay", "inset"] as const),
    split: pick(["cols", "rows"] as const, "cols"),
    groups,
    extras: z
      .array(z.string())
      .optional()
      .transform((v) =>
        v?.filter((x): x is (typeof CASE_EXTRAS)[number] =>
          (CASE_EXTRAS as readonly string[]).includes(x)
        )
      ),
  }),
  table: z.object({
    family: z.literal("table"),
    top: z.object({
      shape: pick(TOPS, "rect"),
      thickness: need(0.6, 14, 2.4),
      radius: opt(0, 40),
      slats: opt(0, 24),
      lip: opt(0, 12),
      seams: opt(0, 3),
    }),
    legs: z.object({
      type: pick(TABLE_LEGS, "corner"),
      shape: maybe(LEG_SHAPES),
      width: opt(0.6, 40),
      inset: opt(0, 45),
    }),
    apron: opt(0, 24),
    drawers: opt(0, 5),
    handle: maybe(HANDLES),
    shelves: opt(0, 4),
    stretcher: maybe(STRETCHERS),
    units: z
      .object({
        side: pick(["left", "right", "both"] as const, "right"),
        width: need(15, 90, 36),
        cells: z.array(cell).min(1).max(8),
      })
      .nullish()
      .transform((v) => v ?? undefined),
    hutch: z
      .object({ height: need(4, 120, 30), depth: need(8, 60, 20), groups })
      .nullish()
      .transform((v) => v ?? undefined),
    nest: opt(1, 3),
    casters: flag,
    mirror: flag,
  }),
  chair: z.object({
    family: z.literal("chair"),
    seat: z.object({
      shape: pick(SEATS, "square"),
      height: need(12, 90, 45),
      width: opt(18, 220),
      depth: opt(18, 90),
      thickness: opt(0.6, 14),
      cushion: opt(0, 14),
    }),
    back: z.object({
      type: pick(BACKS, "panel"),
      count: opt(1, 14),
      start: opt(0, 50),
      cushion: flag,
      round: opt(0, 1),
      wrap: opt(0, 1),
      width: opt(14, 140),
    }),
    arms: maybe(CHAIR_ARMS),
    legs: z.object({
      type: pick(CHAIR_LEGS, "four"),
      shape: maybe(LEG_SHAPES),
      width: opt(0.8, 9),
    }),
    stretcher: maybe(["none", "sides", "box", "h", "ring"] as const),
    headrest: flag,
    tray: flag,
  }),
  sofa: z.object({
    family: z.literal("sofa"),
    layout: pick(SOFA_LAYOUTS, "straight"),
    seats: need(1, 8, 2),
    bench: flag,
    depth: opt(50, 130),
    side: opt(45, 200),
    arms: z.object({
      type: pick(ARMS, "box"),
      width: opt(2, 45),
      height: opt(20, 100),
      sides: maybe(["both", "left", "right", "none"] as const),
    }),
    back: z.object({
      type: pick(SOFA_BACKS, "cushion"),
      height: opt(30, 130),
      cushions: opt(1, 8),
      thickness: opt(5, 40),
    }),
    seat: z.object({
      height: need(18, 70, 44),
      thickness: opt(3, 32),
      tufted: flag,
    }),
    base: z.object({
      type: pick(SOFA_BASES, "legs"),
      height: opt(0, 40),
      shape: maybe(LEG_SHAPES),
    }),
    pillows: opt(0, 6),
    exposed: flag,
  }),
  bed: z.object({
    family: z.literal("bed"),
    kind: pick(BED_KINDS, "frame"),
    head: z.object({
      type: pick(BOARDS, "panel"),
      height: opt(20, 240),
      count: opt(1, 26),
      arch: flag,
    }),
    foot: z.object({
      type: pick(BOARDS, "none"),
      height: opt(10, 160),
      count: opt(1, 26),
    }),
    rail: z.object({ height: need(2, 60, 16), top: need(12, 80, 36) }),
    legs: z.object({
      height: need(0, 60, 12),
      shape: maybe(LEG_SHAPES),
      width: opt(2, 12),
    }),
    drawers: opt(0, 4),
    handle: maybe(HANDLES),
    mattress: opt(8, 32),
    pillows: opt(1, 2),
    desk: flag,
  }),
  lamp: z.object({
    family: z.literal("lamp"),
    mount: pick(MOUNTS, "table"),
    base: z.object({
      type: pick(LAMP_BASES, "disc"),
      width: opt(2, 70),
      height: opt(0.4, 200),
    }),
    stem: z.object({ type: pick(STEMS, "straight"), width: opt(0.6, 18) }),
    shade: z.object({
      type: pick(SHADES, "drum"),
      width: need(3, 130, 24),
      height: need(1.5, 160, 18),
      outline: z
        .array(z.tuple([z.number(), z.number()]))
        .optional()
        .catch(undefined),
    }),
    count: opt(1, 9),
    arrange: maybe(ARRANGE),
  }),
  mirror: z.object({
    family: z.literal("mirror"),
    shape: pick(OUTLINES, "rect"),
    frame: need(0.3, 16, 1.6),
    stand: flag,
    shelf: flag,
  }),
  rug: z.object({
    family: z.literal("rug"),
    shape: pick(OUTLINES, "rect"),
    pattern: pick(RUG_PATTERNS, "solid"),
    pile: opt(0.4, 4),
    fringe: flag,
    stripes: opt(2, 22),
  }),
  plant: z.object({
    family: z.literal("plant"),
    pot: z.object({
      type: pick(POTS, "taper"),
      width: need(4, 110, 16),
      height: need(3, 100, 14),
    }),
    plant: pick(PLANTS, "mound"),
    leaf: z
      .object({
        shape: pick(LEAF_SHAPES, "oval"),
        length: need(0.6, 90, 8),
        width: need(0.1, 60, 3),
        count: opt(3, 170),
      })
      .nullish()
      .transform((v) => v ?? undefined),
    stems: opt(1, 18),
    bloom: z
      .object({ count: need(1, 60, 6), size: need(0.5, 26, 4) })
      .nullish()
      .transform((v) => v ?? undefined),
    legs: opt(0, 90),
    tiers: opt(0, 5),
  }),
  decor: z.object({
    family: z.literal("decor"),
    kind: pick(DECOR, "vessel"),
    profile: z
      .array(z.coerce.number())
      .min(3)
      .max(16)
      .optional()
      .catch(undefined),
    shape: maybe(OUTLINES),
    frame: opt(0.2, 14),
    count: opt(1, 6),
    lid: flag,
    handles: flag,
  }),
  rack: z.object({
    family: z.literal("rack"),
    kind: pick(RACKS, "stand"),
    hooks: opt(1, 14),
    tiers: opt(0, 8),
    casters: flag,
    round: flag,
  }),
  bin: z.object({
    family: z.literal("bin"),
    shape: pick(BINS, "round"),
    taper: opt(0, 0.4),
    lid: maybe(["none", "pedal", "flap", "dome"] as const),
    handles: flag,
    legs: opt(0, 40),
  }),
  soft: z.object({
    family: z.literal("soft"),
    kind: pick(SOFTS, "cushion"),
    stripes: opt(0, 9),
  }),
  appliance: z.object({
    family: z.literal("appliance"),
    kind: pick(APPLIANCES, "oven"),
    doors: maybe([
      "single",
      "top-freezer",
      "bottom-freezer",
      "french",
      "side",
    ] as const),
    bowls: opt(1, 2),
    burners: opt(2, 6),
  }),
  play: z.object({
    family: z.literal("play"),
    kind: pick(PLAY, "display"),
  }),
  "wall-shelf": z.object({
    family: z.literal("wall-shelf"),
    kind: pick(WALL_SHELVES, "board"),
    boards: opt(1, 5),
    thickness: opt(0.8, 7),
  }),
} as const

export type Described = keyof typeof shapes

const DOCS: Record<Described, string> = {
  case: `case: cabinets, bookcases, wardrobes, dressers, TV units, shelving, carts, kitchen and bathroom units.
{"family":"case",
 "frame":"panel" (box with side panels) | "posts" (open corner posts, no side panels: HYLLIS, BROR, RÅSKOG, kitchen carts) | "ladder" (posts with rungs: IVAR),
 "panel": thickness in cm of the visible outer side panels (1.6-2 normal, 3.8 for KALLAX, 5 for LACK),
 "base":{"type":"floor"|"plinth"(closed recessed plinth)|"legs"|"feet"(short blocks)|"frame"(metal underframe)|"casters"|"bracket"(shaped legs with apron, HEMNES)|"wall"(wall mounted, floating),"height":cm from floor to the bottom of the box,"shape":"square"|"round"|"tapered"|"splayed"},
 "top":{"overhang":cm the top board sticks out,"thickness":cm} or null when the top is flush,
 "posts": thickness in cm of visible corner posts that run to the floor (HEMNES, carts), else 0,
 "back": true if there is a back panel, false if you can see through,
 "fronts":"overlay" (doors/drawers cover the whole front) | "inset" (fronts sit inside a visible frame, KALLAX inserts, HEMNES),
 "split":"cols" (first divide into columns, each column into stacked cells top to bottom) | "rows" (first divide into rows from TOP to BOTTOM, each row into cells left to right),
 "groups":[{"size":width of the column or height of the row in cm,"cells":[{"size":height (cols) or width (rows) in cm,"type":T,"n":count,"style":S,"handle":K,"hinge":"l"|"r","mat":slot}]}],
 "extras":[any of "cornice","basin","basin-double" (integrated washbasin on top),"bowl","bowl-double" (round vessel sink standing on top),"bowl-rect","bowl-rect-double" (rectangular vessel sink standing on top),"rails" (thin guard rails around the shelves of a bar cart),"cushion" (seat cushion on top),"towel-rail","push-bar" (cart handle),"brace" (metal X at the back),"mirror"]}
T: "open" (n = loose shelves inside this cell) | "drawer" (n = equal drawers stacked in this cell) | "door" | "doors" (pair) | "glass" (glass door(s), n shelves behind) | "slide" (n sliding panels) | "flap" (tip-up/tip-down front) | "basket" (n wire/plastic baskets or bins stacked) | "box" (textile/cardboard storage box) | "rail" (open with clothes rail) | "panel" (closed fixed panel) | "oven" | "micro" | "gap" (NOTHING there, not even a cabinet: use it for stepped or uneven silhouettes).
S (front style): "flat"|"frame"(shaker frame with recessed panel)|"bead"(frame with vertical boards)|"rib"(vertical ribs)|"louver"|"cane"|"glass"|"mirror"|"mesh"(perforated metal).
K (handle): "none"(push-open or no visible handle)|"knob"|"bar"|"long"(full length strip)|"edge"(finger gap along the top edge)|"cutout"(hole)|"cup"|"ring".
Count shelves, drawers, doors and columns exactly as in the photo. Slots: body, front, top, back, shelf, legs, handle, frame (posts), basket, box, sink, cushion.`,
  table: `table: coffee, side, dining, bar and children's tables, desks, dressing tables, simple nightstands, plain benches without a backrest.
{"family":"table",
 "top":{"shape":"rect"|"rounded"|"round"|"oval"|"pebble"(organic)|"half"(half round),"thickness":cm,"radius":corner radius cm,"slats":number of visible boards for slatted tops else 0,"lip":tray edge height cm else 0,"seams":visible joints across the top (extendable 1, drop leaf 2) else 0},
 "legs":{"type":"corner"(4 legs at the corners)|"splay"(4 slanted legs)|"trestle"(2 end frames with a stretcher)|"a-frame"(2 separate trestles)|"pedestal"(tulip foot)|"cross"(central column with X foot)|"x"(crossed folding legs)|"sled"(U or rectangular frames at both ends)|"panel"(solid side panels)|"hairpin"|"tripod"|"t-frame"(sit/stand column legs)|"box"(solid block)|"spool"(disc, column, disc)|"drum"(cylinder)|"ring"(thin legs standing on a round floor ring)|"c-frame"(open C seen from the front, slides over a sofa),"shape":"square"|"round"|"tapered"|"splayed","width":leg thickness cm,"inset":cm from the edge of the top},
 "apron":height in cm of the board under the top, 0 if none,
 "drawers":number of drawers side by side under the top,"handle":"none"|"knob"|"bar"|"edge"|"cutout"|"cup"|"ring",
 "shelves":number of lower shelves,"stretcher":"none"|"sides"|"h"|"box"|"x",
 "units":{"side":"left"|"right"|"both","width":cm,"cells":[same cells as in case, top to bottom]} for desks standing on a drawer unit, else null,
 "hutch":{"height":cm,"depth":cm,"groups":[as in case]} for shelves standing on the desk top, else null,
 "nest":number of nesting tables 1-3,"casters":bool,"mirror":bool}
Slots: top, legs, apron, shelf, front (drawers), handle, body (drawer unit).`,
  chair: `chair: dining chairs, stools, bar stools, office chairs, high chairs, folding and deck chairs, armchairs with a visible wood or metal frame or a thin moulded shell, benches with a backrest. Upholstered armchairs, wing chairs and tub chairs belong to the sofa family.
{"family":"chair",
 "seat":{"shape":"square"|"rounded"|"round"|"shell"(one moulded piece with the back)|"saddle"|"slats"|"sling"(fabric between bars)|"triangle"(rounded triangle with three legs: KYRRE),"height":cm,"width":cm,"depth":cm,"thickness":cm,"cushion":thickness of a loose or fixed cushion on top, 0 if none},
 "back":{"type":"none"|"panel"|"slats-v"|"slats-h"|"spindles"|"frame"(rails around a thin panel or cane)|"pad"(upholstered)|"cross"(X)|"hoop"(bent bow)|"mesh"|"shell"|"sling","count":number of slats or spindles,"start":cm between seat and lowest part of the back (a small backrest high up has a large start),"cushion":bool,"round":0-1 outline of the top (0 square corners, 0.4 rounded corners, 1 fully round or oval),"wrap":0-1 how far it curves forward around the sitter (0 flat, 0.3 slightly curved, 0.6 clearly curved band, 1 tub chair whose back becomes the arms),"width":cm of the backrest if it differs from the seat},
 "arms":"none"|"frame"(wood or metal rest on a post)|"pad"(office chair rests)|"loop"|"shell"(moulded into the shell),
 "legs":{"type":"four"|"splay"|"sled"|"cantilever"|"pedestal"(round foot)|"star"(star foot, no wheels)|"casters"(star foot with wheels)|"cross"(folding X)|"tripod"|"rocker"|"panel"|"bentwood"(POÄNG style bent wood cantilever)|"bent"(L-shaped bent plywood legs screwed under the seat: FROSTA, KYRRE),"shape":"square"|"round"|"tapered","width":cm},
 "stretcher":"none"|"sides"|"box"|"h"|"ring"(footrest ring),"headrest":bool,"tray":bool}
Slots: seat, back, legs, arms, frame, cushion.`,
  sofa: `sofa: sofas, sleeper sofas, sectionals, upholstered armchairs and wing chairs, ottomans, outdoor sofas with cushions.
{"family":"sofa",
 "layout":"straight"|"chaise-left"|"chaise-right"|"chaise-both"|"corner-left"|"corner-right"|"corner-left-chaise"(corner on the left, chaise on the right)|"corner-right-chaise"|"u"(a corner on both sides) (left/right as you look at the front of the sofa),
 "seats":number of seat cushions along the back,"bench":true when one single cushion spans all seats,
 "depth":cm of the normal seating part (without chaise),"side":cm width of the chaise or depth of the corner return,
 "arms":{"type":"box"|"slim"|"round"|"rolled"|"slope"|"wing"|"pillow"(cushion on the arm)|"wood"|"metal"|"tub"(one curved shell where the back flows into the arms, like TULLSTA)|"none","width":cm,"height":cm from floor at the front,"sides":"both"|"left"|"right"|"none"},
 "back":{"type":"cushion"(loose back cushions)|"tight"(smooth fixed back)|"tufted"|"channel"(vertical channels)|"slats"|"roll"|"none","height":cm from floor of the frame,"cushions":number of back cushions,"thickness":cm},
 "seat":{"height":cm,"thickness":cm of the seat cushion,"tufted":bool},
 "base":{"type":"legs"|"skirt"(fabric to the floor)|"plinth"(dark recessed base)|"sled"|"swivel"|"rocker","height":cm of visible legs,"shape":"square"|"round"|"tapered"|"splayed"},
 "pillows":number of extra throw pillows,"exposed":true when a wooden, metal or rattan frame is visible around loose cushions}
Slots: body (upholstery or frame), cushion (only if a different colour), legs, arms, pillow.`,
  bed: `bed: bed frames, daybeds, bunk and loft beds, cribs.
{"family":"bed","kind":"frame"|"day"(daybed, sofa-like with a long back)|"bunk"|"loft"|"crib"|"canopy"(four posts and top rails)|"house",
 "head":{"type":"panel"(plain)|"framed"(frame with recessed panels)|"slats-v"|"slats-h"|"spindles"|"bars"(thin metal bars)|"pad"(upholstered)|"tufted"|"channel"(upholstered with vertical channels)|"cane"|"storage"|"none","height":cm from floor,"count":number of slats, bars or panels,"arch":bool},
 "foot":{"type": same list,"height":cm,"count":n},
 "rail":{"height":cm height of the side board,"top":cm from floor to its top edge},
 "legs":{"height":cm visible under the side board,"shape":"square"|"round"|"tapered","width":cm},
 "drawers":drawers visible on ONE long side (front for daybeds),"handle":"none"|"knob"|"bar"|"edge"|"cutout"|"cup","mattress":cm thickness,"pillows":1|2,"desk":bool}
Slots: body, headboard (if different), footboard, legs, front (drawers), bedding (duvet colour in the photo, otherwise #eceae5 fabric).`,
  lamp: `lamp: every lamp.
{"family":"lamp","mount":"floor"|"table"|"pendant"|"ceiling"(flush or spotlight rail)|"wall"|"clamp",
 "base":{"type":"disc"|"square"|"tripod"|"block"|"vase"|"ball"|"frame"(four thin legs/box frame)|"cross"(flat crossing feet)|"none","width":cm,"height":cm (tall for vase/ball bases)},
 "stem":{"type":"straight"|"arc"(curved over)|"arm"(jointed work lamp)|"none","width":cm},
 "shade":{"type":"drum"|"cone"|"dome"|"bell"|"globe"|"cylinder"|"bowl"(opens upwards)|"disc"(flat flush light)|"spot"(small spotlight)|"bar"(long tube)|"paper"(paper lantern, round or tall)|"square"|"flower"(petals)|"cage"(wire)|"bulb","width":cm,"height":cm},
 "count":number of shades,"arrange":"single"|"row"|"ring"|"stagger"(different heights)}
Slots: base, stem, shade.`,
  mirror: `mirror: {"family":"mirror","shape":"rect"|"rounded"|"round"|"oval"|"arch"|"pebble","frame":visible frame width cm,"stand":true if it stands on the floor,"shelf":bool}. Slots: frame.`,
  rug: `rug: {"family":"rug","shape":"rect"|"rounded"|"round"|"oval"|"pebble","pattern":"solid"|"border"|"stripes"|"grid"(thin lines)|"checks"|"diamonds"|"abstract"(organic shapes)|"medallion"(oriental)|"dots","pile":cm,"fringe":bool,"stripes":n}. Slots: body (main colour), second, third (pattern colours). Kind is fabric, or fur for sheepskin and very long pile, or weave for jute and sisal.`,
  plant: `plant: plants, pots and plant stands. {"family":"plant","pot":{"type":"taper"|"round"|"square"|"basket"|"bowl"|"none","width":cm,"height":cm},"plant":"rosette"(leaves fan out from the soil: aloe, peace lily, philodendron)|"upright"(stiff blades straight up: sansevieria, grass)|"petiole"(few big leaves on long stalks: monstera, alocasia, strelitzia, anthurium)|"mound"(round bush of many leaves: pothos in a pot, peperomia, chrysanthemum, poinsettia)|"tree"(trunk with a leafy crown: ficus, pachira, maple)|"cane"(bare trunk with a tuft of long leaves on top: dracaena, yucca, beaucarnea)|"stalks"(several stems with leaves all along: bamboo, zamioculcas, eucalyptus)|"trailing"(vines hanging down)|"hedge"(box filled with grass or leaves)|"palm"(feathered fronds)|"conifer"(every fir, spruce, pine or Christmas tree)|"cactus"|"succulent"(small thick rosette)|"orchid"|"none"(empty pot or stand),"leaf":{"shape":"lance"(narrow, pointed)|"oval"|"heart"|"round"|"strap"(long band)|"split"(cut like a monstera)|"needle","length":cm of ONE leaf,"width":cm of ONE leaf,"count":leaves you would count on the plant},"stems":number of trunks, canes, fronds or vines,"bloom":{"count":flowers,"size":cm across} or null,"legs":cm height of legs under the pot else 0,"tiers":number of shelves for plant stands else 0}. Slots: pot, leaf, flower, body (stand).`,
  decor: `decor: vases, candle holders, lanterns, clocks, frames, pictures, posters, boxes, baskets, speakers, soft toys, wreaths, figures.
{"family":"decor","kind":"vessel"(vase, bowl, anything turned)|"candle"|"lantern"|"clock"|"frame"(frames, pictures, posters; count = how many frames)|"figure"|"books"|"basket"|"box"|"wreath"|"speaker"|"toy"|"bear"|"shark",
 "profile":[7-12 relative radii 0-1 of the silhouette from BOTTOM to TOP, for vessel and candle],"shape":"rect"|"rounded"|"round"|"oval"|"arch"|"pebble","frame":cm,"count":n,"lid":bool,"handles":bool}.
Slots: body, second, third, art (picture background), face (clock face), leaf (wreath).`,
  rack: `rack: {"family":"rack","kind":"stand"(coat stand)|"rail"(clothes rack)|"dryer"|"hooks"(wall rack with hooks)|"shoe"|"wine"|"ladder"|"steps"(step stool, tiers = number of steps),"hooks":n,"tiers":shelves,"casters":bool,"round":true for a round foot}. Slots: body, shelf, second (hooks).`,
  bin: `bin: trash cans, laundry baskets and hampers. {"family":"bin","shape":"round"|"square"|"oval","taper":0-0.4 how much narrower the bottom is,"lid":"none"|"pedal"|"flap"|"dome","handles":bool,"legs":cm}. Slots: body, lid.`,
  soft: `soft: {"family":"soft","kind":"cushion"|"curtain"(pair of curtains)|"roller"|"venetian"|"roman"|"pouf"|"beanbag"|"tent"|"parasol"(centre pole)|"hanging-parasol"(side pole)|"hammock","stripes":n}. Slots: body (main fabric colour), second (pattern), pole, base.`,
  appliance: `appliance: {"family":"appliance","kind":"fridge"|"range"(free-standing cooker)|"cooktop"|"oven"|"hood"(chimney)|"hood-slim"|"microwave"|"dishwasher"|"washer"|"sink"|"grill"|"fireplace","doors":"single"|"top-freezer"|"bottom-freezer"|"french"|"side","bowls":1|2,"burners":n}. Slots: body, handle, top.`,
  play: `play: {"family":"play","kind":"kitchen"(play kitchen)|"easel"|"tunnel"|"display"(book display)}. Slots: body, second, third.`,
  "wall-shelf": `wall-shelf: {"family":"wall-shelf","kind":"board"(plain floating board)|"bracket"(board on brackets)|"box"(box or cube)|"ledge"(picture ledge with a front lip)|"tiered"(several boards on wall rails)|"rail","boards":n,"thickness":cm}. Slots: body, bracket.`,
}

const STORE: Described[] = ["case", "table", "rack"]
export const FAMILIES: Record<string, Described[]> = {
  sofa: ["sofa"],
  armchair: ["sofa", "chair"],
  ottoman: ["sofa", "soft", "case"],
  "coffee-table": ["table", "case"],
  "side-table": ["table", "case"],
  "dining-table": ["table"],
  desk: ["table", "case"],
  bar: ["table", "case"],
  "dressing-table": ["table", "case"],
  nightstand: ["case", "table"],
  bench: ["table", "case", "chair"],
  "dining-chair": ["chair"],
  "bar-stool": ["chair"],
  "desk-chair": ["chair"],
  stool: ["chair", "case", "rack"],
  "high-chair": ["chair"],
  lounger: ["chair"],
  bed: ["bed"],
  crib: ["bed"],
  "lamp-floor": ["lamp"],
  "lamp-table": ["lamp"],
  "lamp-ceiling": ["lamp"],
  "lamp-wall": ["lamp"],
  mirror: ["mirror"],
  rug: ["rug"],
  plant: ["plant"],
  decor: ["decor"],
  audio: ["decor", "lamp"],
  basket: ["decor", "bin"],
  bin: ["bin", "case"],
  laundry: ["bin", "rack", "case"],
  "coat-rack": ["rack"],
  cushion: ["soft"],
  curtain: ["soft"],
  parasol: ["soft"],
  "wall-art": ["decor", "case"],
  "wall-shelf": ["wall-shelf", "case"],
  play: ["play", "decor", "soft", "case", "chair"],
  grill: ["appliance", "case"],
  fridge: ["appliance"],
  stove: ["appliance"],
  hood: ["appliance"],
  sink: ["appliance"],
  appliance: ["appliance"],
}
export const familiesOf = (category: string) => FAMILIES[category] ?? STORE

export const RULES = `You turn IKEA product photos into parametric 3D specs. You see the product photo, often a second drawing with measurements, and the listing facts. Answer with ONE JSON object and nothing else.
Rules:
- Describe what you see in the product photo: exact counts, true proportions, the real construction. The overall width, depth and height are already known; every other length is in cm and must fit inside them.
- Left and right are as seen when standing in front of the product.
- "mats" maps slots to ["#rrggbb","kind"]. Give the true colour of the material in neutral light (ignore shadows and highlights). White furniture is about #f5f4f1, white-stained oak #e3d3b8, oak #cfa778, birch #dfc59d, pine #dcb578, black-brown #35291f, walnut #6d4a33. Kinds: ${KINDS.join(", ")}. Use "wood" for visible wood grain, "paint" for plain painted or foil, "gloss" for high-gloss, "weave" for rattan, jute, seagrass and cane, "metal" for powder coated or brushed metal, "chrome" for shiny metal, "frosted" for milky glass, "paper" for paper and fabric lamp shades.
- Only use slots listed for the family. Skip slots you do not need.
- Never mention accessories that are not part of the product.`

export function schemaText(families: Described[]) {
  return `Choose the family that fits best and fill it in.\n\n${families.map((f) => DOCS[f]).join("\n\n")}\n\nAdd "mats" to the object.`
}

export function parseSpec(raw: unknown, allowed: Described[]): Spec {
  const family = (raw as { family?: string })?.family as Described
  if (!allowed.includes(family))
    throw new Error(
      `family must be one of ${allowed.join(", ")}, got ${family}`
    )
  const shape = shapes[family].safeParse(raw)
  if (!shape.success)
    throw new Error(
      shape.error.issues
        .slice(0, 4)
        .map((i) => `${i.path.join(".")}: ${i.message}`)
        .join("; ")
    )
  const m = mats.safeParse((raw as { mats?: unknown }).mats)
  if (!m.success) throw new Error(m.error.issues[0].message)
  return JSON.parse(JSON.stringify({ ...shape.data, mats: m.data })) as Spec & {
    family: Family
  }
}
