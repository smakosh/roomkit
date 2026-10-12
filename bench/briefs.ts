import type { Answers } from "@/lib/types"

export interface Brief {
  id: string
  answers: Answers
  expect: string[][]
  avoid: string[]
}

const brief = (
  id: string,
  answers: Answers,
  expect: string[][] = [],
  avoid: string[] = []
): Brief => ({ id, answers, expect, avoid })

export const BRIEFS: Brief[] = [
  brief(
    "living-cinema-cat",
    {
      room: "living",
      style: "japandi",
      palette: "oat",
      lighting: "evening",
      budget: "balanced",
      focus: "movie nights and gaming",
      notes: "We have a cat and love reading.",
    },
    [["tv"], ["media", "side-table"]]
  ),
  brief(
    "living-friday-hosts",
    {
      room: "living",
      style: "scandinavian",
      palette: "sage",
      lighting: "daylight",
      budget: "lean",
      focus: "hosting friends and entertaining",
      notes: "Small apartment, eight friends over most Fridays.",
    },
    [["armchair", "ottoman", "bench"]]
  ),
  brief(
    "living-home-cinema",
    {
      room: "living",
      style: "industrial",
      palette: "mono",
      lighting: "night",
      budget: "splurge",
      focus: "movie nights and gaming",
      notes: "Home cinema feel with big sound.",
    },
    [["product:televisionModern"], ["product:speaker"], ["media"]]
  ),
  brief(
    "living-records-plants",
    {
      room: "living",
      style: "bohemian",
      palette: "terra",
      lighting: "golden",
      budget: "lean",
      focus: "reading, music and plants",
      notes: "Big record collection and as many plants as possible.",
    },
    [["shelving"], ["plant"]],
    ["tv"]
  ),
  brief(
    "living-wfh-corner",
    {
      room: "living",
      style: "modern",
      palette: "coast",
      lighting: "daylight",
      budget: "balanced",
      focus: "relaxing and lounging",
      notes: "I work from home in this room two days a week.",
    },
    [["desk"], ["desk-chair"]]
  ),
  brief(
    "living-no-screens",
    {
      room: "living",
      style: "classic",
      palette: "jewel",
      lighting: "evening",
      budget: "splurge",
      focus: "reading, music and plants",
      notes: "No TV in this room, it is for conversation.",
    },
    [["armchair"], ["lamp-floor", "lamp-table"]],
    ["tv", "media", "computer"]
  ),
  brief(
    "bedroom-light-sleepers",
    {
      room: "bedroom",
      style: "scandinavian",
      palette: "oat",
      lighting: "evening",
      budget: "balanced",
      focus: "deep restful sleep",
      notes: "A couple, both light sleepers.",
    },
    [["product:bedDouble"]],
    ["tv", "computer", "desk"]
  ),
  brief(
    "bedroom-two-monitors",
    {
      room: "bedroom",
      style: "modern",
      palette: "mono",
      lighting: "daylight",
      budget: "balanced",
      focus: "working from home",
      notes: "Two monitors and video calls all day.",
    },
    [["product:deskCorner"], ["desk-chair"], ["product:computerScreen"]]
  ),
  brief(
    "bedroom-siblings",
    {
      room: "bedroom",
      style: "bohemian",
      palette: "terra",
      lighting: "golden",
      budget: "lean",
      focus: "a playful kids room",
      notes: "Two siblings share this room.",
    },
    [["product:bedBunk"]]
  ),
  brief(
    "bedroom-night-reader",
    {
      room: "bedroom",
      style: "japandi",
      palette: "sage",
      lighting: "evening",
      budget: "splurge",
      focus: "a cozy reading corner",
      notes: "Hundreds of books, I read every night.",
    },
    [
      ["armchair", "bench"],
      ["lamp-floor", "lamp-table", "lamp-wall"],
      ["shelving"],
    ]
  ),
  brief(
    "bedroom-no-closet",
    {
      room: "bedroom",
      style: "classic",
      palette: "jewel",
      lighting: "night",
      budget: "splurge",
      focus: "deep restful sleep",
      notes: "Lots of clothes and no built-in closet.",
    },
    [["product:bookcaseClosedDoors"]],
    ["tv", "computer"]
  ),
  brief(
    "bedroom-tiny-studio",
    {
      room: "bedroom",
      style: "industrial",
      palette: "coast",
      lighting: "daylight",
      budget: "lean",
      focus: "working from home",
      notes: "Tiny studio, every centimeter counts.",
    },
    [["product:bedSingle"], ["desk"]]
  ),
  brief(
    "kitchen-family-dinners",
    {
      room: "kitchen",
      style: "scandinavian",
      palette: "oat",
      lighting: "daylight",
      budget: "balanced",
      focus: "hosting long dinners",
      notes: "Family of five plus friends most weekends.",
    },
    [["product:table", "product:tableCrossCloth"], ["dining-chair"]]
  ),
  brief(
    "kitchen-breakfast-bar",
    {
      room: "kitchen",
      style: "industrial",
      palette: "mono",
      lighting: "night",
      budget: "balanced",
      focus: "quick breakfasts at a bar",
      notes: "Small open-plan kitchen.",
    },
    [["bar"], ["bar-stool"]]
  ),
  brief(
    "kitchen-gas-cook",
    {
      room: "kitchen",
      style: "classic",
      palette: "terra",
      lighting: "golden",
      budget: "splurge",
      focus: "serious home cooking",
      notes: "I cook every day and want gas burners.",
    },
    [["product:kitchenStove"], ["hood"]]
  ),
  brief(
    "kitchen-studio-coffee",
    {
      room: "kitchen",
      style: "modern",
      palette: "coast",
      lighting: "daylight",
      budget: "lean",
      focus: "morning coffee rituals",
      notes: "Studio apartment, just me.",
    },
    [["product:kitchenCoffeeMachine"], ["product:kitchenFridgeSmall"]]
  ),
  brief(
    "kitchen-seamless-calm",
    {
      room: "kitchen",
      style: "japandi",
      palette: "sage",
      lighting: "evening",
      budget: "splurge",
      focus: "hosting long dinners",
      notes: "A calm, seamless kitchen wall with nothing on show.",
    },
    [["dining-table"], ["product:kitchenFridgeBuiltIn"]]
  ),
  brief(
    "kitchen-radio-cook",
    {
      room: "kitchen",
      style: "bohemian",
      palette: "jewel",
      lighting: "golden",
      budget: "lean",
      focus: "morning coffee rituals",
      notes: "The radio is always on while I cook.",
    },
    [["product:radio"], ["appliance"]]
  ),
  brief(
    "bathroom-spa-ritual",
    {
      room: "bathroom",
      style: "japandi",
      palette: "sage",
      lighting: "evening",
      budget: "splurge",
      focus: "long spa-like soaks",
      notes: "A wind-down ritual every night.",
    },
    [["bathtub"]],
    ["laundry", "bin"]
  ),
  brief(
    "bathroom-rush-hour",
    {
      room: "bathroom",
      style: "modern",
      palette: "mono",
      lighting: "daylight",
      budget: "balanced",
      focus: "fast efficient mornings",
      notes: "Small bathroom, two of us getting ready at once.",
    },
    [["shower"], ["mirror"]]
  ),
  brief(
    "bathroom-hide-everything",
    {
      room: "bathroom",
      style: "scandinavian",
      palette: "oat",
      lighting: "daylight",
      budget: "balanced",
      focus: "lots of hidden storage",
      notes: "Nothing should be left out on show.",
    },
    [["product:bathroomCabinetDrawer"], ["bath-storage"]]
  ),
  brief(
    "bathroom-vintage-soak",
    {
      room: "bathroom",
      style: "classic",
      palette: "terra",
      lighting: "golden",
      budget: "lean",
      focus: "long spa-like soaks",
      notes: "A vintage feel, like an old hotel.",
    },
    [["bathtub"], ["product:bathroomSink"]]
  ),
  brief(
    "bathroom-laundry-flat",
    {
      room: "bathroom",
      style: "industrial",
      palette: "coast",
      lighting: "night",
      budget: "lean",
      focus: "doing laundry at home",
      notes: "There is no utility room in the flat.",
    },
    [["laundry"]]
  ),
  brief(
    "bathroom-green-mornings",
    {
      room: "bathroom",
      style: "bohemian",
      palette: "jewel",
      lighting: "golden",
      budget: "balanced",
      focus: "fast efficient mornings",
      notes: "We love plants everywhere.",
    },
    [["shower"], ["plant"]]
  ),
]

export const REPEAT_BRIEFS = [
  "living-cinema-cat",
  "bedroom-night-reader",
  "kitchen-gas-cook",
  "bathroom-rush-hour",
]
