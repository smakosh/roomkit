const EXCLUDE =
  /cover|\bleg|(?<!with )armrest|handle|knob|shade|^doors?$|^door,|^door for|^sliding door|^glass door|pair of|\blid\b|\bsection\b|\bmodules?\b|set of|chair pad|cushion|pillow|sheet|duvet|throw|bedspread|towel|curtain|bulb|tabletop|countertop|insert|organizer|interior|\brail|hook|panel|fitting|plinth|cord|^shelf$|bracket|caster|accessor|slatted|mattress|guard|tent|canopy|pegboard|combination\/|and \d|\d chairs|\d armchairs|and chair|chair and|table and|\+|bundle|mitt|cabinet for|cab f|box for|top cab|base cab f|hoodie|dish|front for|bed tray|mirror door|oven mitt|underlay|holder for|storage for|herb|frame only|seat shell|underframe for|and footstool|with ottoman|bc w/

const EARLY = [
  [
    "wall-shelf",
    /^wall shelf(?! wi?t?h? ?rail)|^picture ledge|^corner wall shelf|^wall-mounted shelving unit/,
  ],
  [
    "wall-art",
    /^wall clock|^clock$|^picture\b|^poster$|^frame with poster$|^collage frame|^wall decoration|^artificial wreath|^frame$|^frame for \d/,
  ],
  [
    "curtain",
    /curtains?(, 1 pair| with tie-backs)|^(black-out |sheer |double layered )?(roller|venetian|roman|cellular) blind|room darkening cellular blind/,
  ],
  ["cushion", /^cushion$|^cushion cover$|^throw pillow$|^cushion, outdoor$/],
  [
    "stool",
    /^stool$|^stool, outdoor|^step stool$|^step stool with|^children's stool|^storage stool|^stool with storage|^folding stool/,
  ],
  [
    "cart",
    /^utility cart|^kitchen cart|^cart$|^serving cart|^trolley with|^computer cart/,
  ],
  [
    "high-chair",
    /^high chair with|^junior chair|^multi-functional child chair/,
  ],
  [
    "parasol",
    /^umbrella( with base|, hanging)?$|^hanging umbrella with base|^hammock with stand/,
  ],
  [
    "play",
    /^play kitchen|^mini-play kitchen|^kitchen for children|^children's tent|^easel|^play tunnel|^book display|^display shelf$|^toy storage with|^soft toy$|^children's picnic|^balance board|^doll/,
  ],
  [
    "grill",
    /^(charcoal|gas) grill|^grill$|^outdoor kitchen( island| w (gas|charcoal) grill)?$/,
  ],
  [
    "basket",
    /^basket$|^storage basket$|^basket with|^mesh basket$|^box$|^box with lid$|^storage box with lid$|^storage case$/,
  ],
  ["dressing-table", /^dressing table/],
  [
    "pantry",
    /^high cabinet (with|for oven|for micro|for fridge)|^high cab(inet)? (f|w) |^hi cb |^hi cab /,
  ],
  ["appliance", /^built-in dishwasher|^true convection wall oven/],
  ["hood", /^(under cabinet|wall mounted|ceiling-mounted) range hood/],
  [
    "stove",
    /^range with|^(portable )?induction cooktop|^glass ceramic cooktop|^gas cooktop/,
  ],
]

export const RULES = [
  [
    "lounger",
    /sun lounger|sunlounger|deck chair|^lounger|day bed, outdoor|reclining chair, outdoor/,
  ],
  ["crib", /^crib\b|^crib,|^crib with|^extendable crib/],
  ["shoe-storage", /shoe cabinet|shoe rack|shoe storage|bench with shoe/],
  [
    "bed",
    /bed frame|^daybed|loft bed|bunk bed|^bed\b|children's bed|^extendable bed/,
  ],
  [
    "sofa",
    /^sofa\b|^sofa with|-seat sofa|^loveseat|^modular loveseat|^sectional|sleeper sofa|mod sofa|^corner sofa|^corner sectional|sofa-bed|^u-shaped sofa|^mod(ular)? corner sofa/,
  ],
  [
    "armchair",
    /armchair|rocking chair|recliner|easy chair|lounge chair|^wing chair/,
  ],
  ["ottoman", /^ottoman|^pouf|^footstool/],
  ["coffee-table", /^coffee table/],
  ["nightstand", /nightstand|bedside table/],
  ["side-table", /^side table|nesting tables|^end table/],
  [
    "media",
    /^tv unit|^tv bench|^tv storage|^tv\/storage|^media storage|^tv stand/,
  ],
  ["sideboard", /^sideboard|^buffet/],
  ["wardrobe", /wardrobe/],
  [
    "dresser",
    /dresser|chest of drawers|-drawer chest|^chest of|changing table|^drawer unit|^chest with|^mini chest/,
  ],
  [
    "desk-chair",
    /office chair|swivel chair|gaming chair|desk chair|conference chair/,
  ],
  [
    "desk",
    /^desk\b|^gaming desk$|^workstation|^writing desk|^computer desk|^corner desk/,
  ],
  ["bar-stool", /bar stool|counter stool|^bar chair|^bar stool/],
  ["bar", /kitchen island|^island|^bar table/],
  [
    "dining-table",
    /^table$|^dining table|^extendable table|^drop-leaf table|^children's table|^gateleg table/,
  ],
  [
    "dining-chair",
    /^chair$|^chair with armrests|^folding chair|^stackable chair|^children's chair|^dining chair|^chair,/,
  ],
  ["lamp-floor", /floor lamp|floor uplighter|floor\/reading lamp/],
  ["lamp-table", /table lamp|desk lamp|work lamp/],
  [
    "lamp-ceiling",
    /pendant lamp|ceiling lamp|chandelier|ceiling light|ceiling spotlight/,
  ],
  ["lamp-wall", /wall lamp|wall light|wall spotlight|wall sconce/],
  ["rug", /^rug\b|^rug,|^door mat|^doormat|^runner|^bath mat|^sheepskin/],
  ["plant", /artificial potted plant|^potted plant|^plant pot|^plant stand/],
  [
    "decor",
    /^vase|^candle holder|^lantern|^decoration|^sculpture|^clock|^wall clock|^table clock|^candlestick/,
  ],
  ["audio", /speaker|soundbar/],
  ["bench", /^bench\b|^storage bench|^bench with/],
  ["coat-rack", /coat stand|coat rack|hat and coat|clothes rack|clothes stand/],
  ["vanity", /bathroom vanity|wash-stand|^vanity/],
  [
    "bath-storage",
    /mirror cabinet|mirror cab|medicine cabinet|over-the-toilet/,
  ],
  ["mirror", /^mirror\b|^full length mirror|^wall mirror/],
  ["upper-cabinet", /^wall cabinet/],
  ["counter", /^base cabinet/],
  ["sink", /^sink$|^inset sink|^kitchen sink|single-bowl|double-bowl/],
  [
    "fridge",
    /^(top-freezer |bottom-freezer |french door |side-by-side |integrated )?(refrigerator|fridge|freezer)/,
  ],
  ["stove", /^range\b|^cooktop|^oven|^electric range|^induction/],
  ["hood", /^range hood|^hood|^extractor/],
  ["appliance", /microwave/],
  [
    "bin",
    /trash can|waste bin|^bin\b|^bin with|recycling|pedal bin|waste sorting/,
  ],
  [
    "laundry",
    /laundry basket|laundry bag|drying rack|^washer|^dryer|laundry hamper/,
  ],
  [
    "shelving",
    /^bookcase|^shelf unit|^shelving unit|section shelving|^storage combination|^open storage|^display cabinet|^glass-door cabinet|^storage with sliding glass|^cabinet with|^cabinet$|^storage unit|^bookshelf|^open cabinet|^open shelf unit|^\d section shelving unit|^wall-mounted cabinet combination|^wall-mounted storage combination/,
  ],
]

export const isOutdoor = (p) =>
  /outdoor|garden|balcony|patio/i.test(
    `${p.typeName ?? ""} ${(p.path ?? []).join(" ")} ${p.business ?? ""}`
  )

const PARTS =
  /suction cup|bench pad|seat pad|armchair frame|recycling bag|pull-out frame|separator|chandelier candle|desk pad|desk divider|desk top$|bed pocket|lighting str|^connector |^cvr /
const CARCASS =
  /^(BESTÅ|TROFAST|JONAXEL|PLATSA|PAX|KOMPLEMENT|BOAXEL|SEKTION|ENHET|NORDLI|SMÅSTAD|EKET)(?!\p{L})/u

export function classify(p) {
  const t = (p.typeName ?? "").toLowerCase()
  if (!t || /^cover|slipcover/.test(t) || PARTS.test(t)) return null
  if (t === "frame" && CARCASS.test(p.name ?? "")) return null
  for (const [cat, re] of EARLY)
    if (re.test(t))
      return cat === "pantry" && /bath/i.test(p.business ?? "")
        ? "bath-storage"
        : cat
  if (
    EXCLUDE.test(t) &&
    !/^(upholstered |high |four-poster |loft |bunk |children's )?bed frame(?! with mattress)/.test(
      t
    )
  )
    return null
  if (
    /parasol|umbrella|gazebo|pergola|hammock|grill|barbecue|trampoline|pool|swing|canopy|awning|screen/.test(
      t
    )
  )
    return null
  for (const [cat, re] of RULES)
    if (re.test(t)) {
      if (cat === "upper-cabinet" && /bath/i.test(p.business ?? ""))
        return "bath-storage"
      return cat
    }
  return null
}

const BED_SIZES = {
  twin: [99, 191],
  "twin xl": [99, 203],
  full: [137, 191],
  double: [137, 191],
  queen: [152, 203],
  king: [193, 203],
  "california king": [183, 213],
  crib: [71, 132],
}

const FRACTION = /(\d+)\s+(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+(?:\.\d+)?)/g

const UNICODE = {
  "¼": " 1/4",
  "½": " 1/2",
  "¾": " 3/4",
  "⅛": " 1/8",
  "⅜": " 3/8",
  "⅝": " 5/8",
  "⅞": " 7/8",
}

export function toCm(text) {
  if (!text) return null
  const s = text.replace(/[¼½¾⅛⅜⅝⅞]/g, (c) => UNICODE[c])
  if (/cm/.test(s)) return parseNumber(s)
  const v = inches(s.replace(/"/g, " ").trim()) * 2.54
  return v > 0 ? v : null
}

function inches(s) {
  let total = 0
  let feet = 0
  const ft = s.match(/^(.*?)'(.*)$/)
  if (ft) {
    feet = parseNumber(ft[1])
    s = ft[2]
  }
  total = parseNumber(s)
  return feet * 12 + total
}

function parseNumber(s) {
  FRACTION.lastIndex = 0
  const m = FRACTION.exec(s)
  if (!m) return 0
  if (m[1]) return +m[1] + +m[2] / +m[3]
  if (m[4]) return +m[4] / +m[5]
  return +m[6]
}

export function parseMeasure(text) {
  if (!text) return null
  const lower = text.toLowerCase().trim()
  for (const [k, v] of Object.entries(BED_SIZES))
    if (lower === k || lower.startsWith(`${k},`) || lower === `${k} size`)
      return { bed: v }
  if (!/["']/.test(text)) return null
  const parts = text
    .replace(/[¼½¾⅛⅜⅝⅞]/g, (c) => UNICODE[c])
    .replace(/["]\s*$/, "")
    .replace(/ø\s*/gi, "")
    .split(/x/i)
    .map((s) => inches(s.replace(/"/g, " ").trim()) * 2.54)
    .filter((v) => v > 0)
  return parts.length ? { parts } : null
}
