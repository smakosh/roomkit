import type { Finish, Lighting, PlacedOverride, RoomType, Turn } from "./types"

export interface DemoOptions {
  size: { w: number; d: number }
  lighting?: Lighting
  finish?: Finish
  wall?: string
  floor?: string
  layout?: PlacedOverride[]
}

type Args = [
  id: string,
  kind: RoomType,
  palette: string,
  ids: string[],
  options: DemoOptions,
]

const at = (
  id: string,
  x: number,
  y: number,
  z: number,
  turn: Turn,
  copy = 1
): PlacedOverride => ({
  key: `${/^s?\d/.test(id) ? "ikea-" : ""}${id}#${copy}`,
  x,
  y,
  z,
  turn,
})

export const DEMO: Args[] = [
  [
    "living",
    "living",
    "sage",
    [
      "s59485203",
      "70389356",
      "20576435",
      "90586638",
      "60321324",
      "80613190",
      "40610607",
      "90438515",
      "80528168",
    ],
    {
      size: { w: 540, d: 440 },
      wall: "#f1ede4",
      floor: "#d9bb8e",
      finish: { wall: "panelling" },
      layout: [
        at("s59485203", 118, 0, 1, 0),
        at("90586638", 1, 0, 176, 1),
        at("fx-tv", 10, 56, 203, 1),
        at("20576435", 150, 0, 112, 0),
        at("70389356", 196, 0, 172, 0),
        at("80613190", 300, 0, 292, 0),
        at("60321324", 448, 0, 8, 0),
        at("40610607", 4, 0, 4, 0),
        at("80528168", 150, 128, 0, 0),
      ],
    },
  ],
  [
    "kitchen",
    "kitchen",
    "coast",
    [
      "s69158007",
      "30591020",
      "s79506407",
      "50372267",
      "70462158",
      "70462144",
      "40416498",
      "20566747",
      "40441025",
      "10069107",
    ],
    {
      size: { w: 440, d: 400 },
      wall: "#e1eaef",
      floor: "#cfcdc8",
      finish: { floor: "checker" },
    },
  ],
  [
    "bedroom",
    "bedroom",
    "oat",
    [
      "00588076",
      "20200456",
      "s29655522",
      "80321380",
      "10607668",
      "10559889",
      "60613172",
      "70315030",
      "10287049",
    ],
    {
      size: { w: 470, d: 420 },
      wall: "#efe6da",
      floor: "#c9a27e",
      finish: { floor: "herringbone" },
      layout: [
        at("s29655522", 268, 0, 1, 0),
        at("00588076", 62, 0, 1, 0),
        at("20200456", 10, 0, 2, 0),
        at("20200456", 211, 0, 2, 0, 2),
        at("80321380", 21, 69.9, 8, 0),
        at("80321380", 222, 69.9, 8, 0, 2),
        at("10607668", 14, 0, 96, 0),
        at("60613172", 22, 0, 300, 1),
        at("10287049", 392, 0, 86, 0),
      ],
    },
  ],
  [
    "bathroom",
    "bathroom",
    "coast",
    ["s39629556", "60507204", "70535310", "50426802", "30586783", "80177170"],
    {
      size: { w: 330, d: 270 },
      wall: "#dfe9ec",
      floor: "#e9e6df",
      finish: { floor: "tiles", wall: "tiles" },
    },
  ],
  [
    "office",
    "office",
    "terra",
    [
      "10244743",
      "90289172",
      "50508652",
      "00323887",
      "40629145",
      "80601917",
      "40111987",
      "20426691",
    ],
    { size: { w: 360, d: 330 }, wall: "#efdccb", floor: "#b9805b" },
  ],
]

export const SHELF = [
  "20631663",
  "s59305928",
  "40104294",
  "70540665",
  "30586783",
  "40613173",
  "80213074",
  "20522046",
  "00211088",
  "s29449706",
  "90289172",
  "10576191",
  "20110903",
  "s09574367",
]

export const MANUAL = "20631663"

export const demoIds = () => [
  ...new Set([...DEMO.flatMap((d) => d[3]), ...SHELF, MANUAL]),
]
