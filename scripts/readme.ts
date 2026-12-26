import { mkdirSync, readFileSync, writeFileSync } from "node:fs"

import stats from "../lib/ikea-stats.json"
import { PRODUCTS, sizeText } from "../lib/catalog"
import { composeDesign, linesOf } from "../lib/home"
import { compose, type Composition } from "../lib/layout"
import { roomLabel, styleLabel } from "../lib/options"
import {
  bestQuarter,
  fmt,
  pieceSvg,
  sceneOf,
  shadow,
  type Piece,
} from "../lib/scene"
import { demoFlat } from "../lib/server/demo"
import { fitted } from "../lib/server/fit"
import { recommendInstant } from "../lib/server/ikea"
import type { Answers, Finish, Palette } from "../lib/types"

const OUT = ".github/assets/readme"
const FONT =
  "'Noto Sans',-apple-system,BlinkMacSystemFont,'Segoe UI',Helvetica,Arial,sans-serif"
const WORD =
  "M17.9 -26Q18.7 -26 19.5 -25.9Q20.2 -25.8 20.7 -25.7L19.9 -18.3Q19.4 -18.4 18.8 -18.5Q18.1 -18.6 17 -18.6Q16 -18.6 15 -18.3Q14 -18.1 13.1 -17.4Q12.2 -16.8 11.6 -15.7Q11.1 -14.5 11.1 -12.8V0H3.2V-25.5H9.2L10.4 -21.3H10.7Q11.4 -22.6 12.5 -23.7Q13.7 -24.7 15 -25.3Q16.4 -26 17.9 -26ZM45.8 -12.8Q45.8 -9.6 44.9 -7.1Q44.1 -4.7 42.4 -3Q40.8 -1.3 38.5 -0.4Q36.1 0.5 33.2 0.5Q30.5 0.5 28.2 -0.4Q25.9 -1.3 24.3 -3Q22.6 -4.7 21.7 -7.1Q20.7 -9.6 20.7 -12.8Q20.7 -17.1 22.2 -20Q23.8 -22.9 26.6 -24.4Q29.4 -26 33.3 -26Q37 -26 39.8 -24.4Q42.6 -22.9 44.2 -20Q45.8 -17.1 45.8 -12.8ZM28.7 -12.8Q28.7 -10.5 29.2 -8.8Q29.6 -7.1 30.7 -6.3Q31.7 -5.5 33.3 -5.5Q34.9 -5.5 35.9 -6.3Q36.9 -7.1 37.3 -8.8Q37.8 -10.5 37.8 -12.8Q37.8 -15.2 37.3 -16.8Q36.9 -18.4 35.9 -19.2Q34.9 -20 33.3 -20Q30.9 -20 29.8 -18.2Q28.7 -16.3 28.7 -12.8ZM72.5 -12.8Q72.5 -9.6 71.6 -7.1Q70.7 -4.7 69.1 -3Q67.5 -1.3 65.1 -0.4Q62.8 0.5 59.9 0.5Q57.2 0.5 54.9 -0.4Q52.6 -1.3 50.9 -3Q49.3 -4.7 48.3 -7.1Q47.4 -9.6 47.4 -12.8Q47.4 -17.1 48.9 -20Q50.4 -22.9 53.3 -24.4Q56.1 -26 60 -26Q63.7 -26 66.5 -24.4Q69.3 -22.9 70.9 -20Q72.5 -17.1 72.5 -12.8ZM55.4 -12.8Q55.4 -10.5 55.9 -8.8Q56.3 -7.1 57.3 -6.3Q58.4 -5.5 60 -5.5Q61.6 -5.5 62.6 -6.3Q63.6 -7.1 64 -8.8Q64.5 -10.5 64.5 -12.8Q64.5 -15.2 64 -16.8Q63.6 -18.4 62.6 -19.2Q61.6 -20 59.9 -20Q57.6 -20 56.5 -18.2Q55.4 -16.3 55.4 -12.8ZM105.7 -26Q110.1 -26 112.4 -23.7Q114.6 -21.5 114.6 -16.6V0H106.8V-14.4Q106.8 -17.3 105.9 -18.5Q105 -19.7 103.3 -19.7Q100.8 -19.7 99.8 -17.8Q98.9 -15.9 98.9 -12.3V0H91V-14.4Q91 -16.3 90.6 -17.4Q90.3 -18.6 89.5 -19.2Q88.8 -19.7 87.6 -19.7Q85.9 -19.7 84.9 -18.8Q83.9 -17.8 83.5 -16Q83.1 -14.2 83.1 -11.6V0H75.3V-25.5H81.2L82.4 -22.3H82.6Q83.3 -23.4 84.4 -24.2Q85.5 -25 87 -25.5Q88.4 -26 90.2 -26Q93.1 -26 94.9 -25Q96.8 -24 97.9 -22.3H98.2Q99.4 -24.1 101.3 -25Q103.3 -26 105.7 -26ZM126.4 -20.4Q126.4 -18.9 126.3 -17.2Q126.2 -15.6 126 -14.1H126.1Q126.5 -14.7 127 -15.4Q127.5 -16.1 128 -16.7Q128.5 -17.4 129 -18L135.5 -25.5H144.2L134.7 -14.5L144.8 0H135.8L129.3 -9.8L126.4 -7.5V0H118.6V-35.3H126.4ZM153.4 -25.5V0H145.5V-25.5ZM149.5 -35.6Q151.2 -35.6 152.5 -34.9Q153.7 -34.1 153.7 -32Q153.7 -29.9 152.5 -29.1Q151.2 -28.3 149.5 -28.3Q147.8 -28.3 146.5 -29.1Q145.3 -29.9 145.3 -32Q145.3 -34.1 146.5 -34.9Q147.8 -35.6 149.5 -35.6ZM169.1 -5.7Q170.2 -5.7 171.3 -6Q172.3 -6.2 173.4 -6.6V-0.8Q172.1 -0.3 170.5 0.1Q168.8 0.5 166.6 0.5Q164.2 0.5 162.4 -0.3Q160.6 -1.1 159.5 -2.9Q158.5 -4.8 158.5 -8.2V-19.6H155.3V-22.9L159.1 -25.4L161.3 -30.8H166.3V-25.5H173.1V-19.6H166.3V-8.4Q166.3 -7.1 167.1 -6.4Q167.8 -5.7 169.1 -5.7Z"

const THEMES = {
  light: {
    ink: "#111111",
    paper: "#ffffff",
    bench: "#f3f3f0",
    grid: "#e6e6e1",
    soft: "#595955",
    flash: "#ffdb00",
  },
  dark: {
    ink: "#eef3f8",
    paper: "#10253f",
    bench: "#081526",
    grid: "#0f2138",
    soft: "#a7b9cd",
    flash: "#0058a3",
  },
}
type Theme = (typeof THEMES)["light"]

const still =
  "@media (prefers-reduced-motion:reduce){*{animation:none!important}}"
const money = (n: number) =>
  `$${n.toLocaleString("en-US", { minimumFractionDigits: n % 1 ? 2 : 0, maximumFractionDigits: 2 })}`
const small = (s = "") => s.replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase())
const brief = (type = "") => {
  const [what] = type.split(",")
  return what.length > 25 ? what.split(" with ")[0] : what
}
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;")
const save = (name: string, body: string) =>
  writeFileSync(`${OUT}/${name}`, body.replace(/\n\s*/g, ""))

const mark = (t: Theme) =>
  `<g stroke="${t.ink}" stroke-width="2.2" stroke-linejoin="round"><path d="M20 3 36 12 20 21 4 12Z" fill="#ffdb00"/><path d="M4 12v16l16 9V21Z" fill="${t.paper}"/><path d="M36 12v16l-16 9V21Z" fill="#0058a3"/><path d="M24.8 33.8V25l5.6-3.2v8.9" fill="${t.paper}"/></g>`

const wordmark = (t: Theme) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 236 60" width="236" height="60" role="img" aria-label="roomkit"><g transform="translate(0 6) scale(1.2)">${mark(t)}</g><path transform="translate(58 47)" fill="${t.ink}" d="${WORD}"/></svg>`

function reach(piece: Piece) {
  const [, dx, dy] =
    /translate\(([-\d.]+)[ ,]([-\d.]+)\)/.exec(pieceSvg(piece, "h", false)) ??
    []
  const [x, y, w, h] = piece.drawing.viewBox
  return { cx: Number(dx) + x + w / 2, cy: Number(dy) + y + h / 2, w, h }
}

function hero(theme: keyof typeof THEMES) {
  const t = THEMES[theme]
  const [W, H] = [1200, 640]
  const room = demoFlat()[0]
  const { composition } = composeDesign(room)
  const scene = sceneOf(composition, {
    palette: room.design.palette,
    uid: "h",
    quarter: 0,
    ...(room.finish ? { finish: room.finish } : {}),
  })
  const drawn = [...scene.rugs, ...scene.items]
  const lines = linesOf(room.design, composition).sort((a, b) => {
    const size = (id: string) => {
      const { category, dims } = PRODUCTS.get(id)!
      return category === "rug" ? 1e9 : dims.w * dims.d * dims.h
    }
    return size(b.productId) - size(a.productId)
  })
  const total = lines.reduce((s, l) => s + l.each * l.count, 0)
  const { frame } = scene
  const K = Math.min(720 / frame.w, 600 / frame.h)
  const at = {
    x: 452 + (724 - frame.w * K) / 2 - frame.x * K,
    y: (H - frame.h * K) / 2 - frame.y * K,
  }
  const T = 9 + lines.length * 0.85
  const pc = (s: number) => `${((s / T) * 100).toFixed(2)}%`
  const out = T - 2.2
  const row = Math.min(58, 452 / lines.length)
  const top = 96
  const css: string[] = []
  const rowOf = new Map(lines.map((l, i) => [l.productId, i]))
  const host = (p: Piece) =>
    rowOf.get(p.placed.productId) ??
    lines.findIndex((l) => PRODUCTS.get(l.productId)!.category === "media")
  const starts = lines.map((_, i) => 1 + i * 0.85)
  const move = new Map<Piece, string>()
  drawn.forEach((p, n) => {
    const i = Math.max(0, host(p))
    const box = reach(p)
    const own = rowOf.has(p.placed.productId)
    const cell = [126, top + row * (i + 0.5)]
    const dx = (cell[0] - at.x) / K - box.cx
    const dy = (cell[1] - at.y) / K - box.cy
    const s = own ? Math.min(64 / K / box.w, (row - 12) / K / box.h, 1) : 0.05
    const from = `transform:translate(${fmt(dx)}px,${fmt(dy)}px) scale(${s.toFixed(3)});opacity:${own ? 1 : 0}`
    const mid = `transform:translate(${fmt(dx * 0.45)}px,${fmt(dy * 0.45 - 34)}px) scale(${(s + (1 - s) * 0.6).toFixed(3)});opacity:1`
    const [a, b] = [starts[i], starts[i] + 0.95]
    css.push(
      `@keyframes f${n}{0%,${pc(a)}{${from}}${pc(a + 0.5)}{${mid}}${pc(b)},${pc(out)}{transform:none;opacity:1}${pc(out + 0.5)}{transform:none;opacity:0}${pc(out + 0.51)}{transform:translate(${fmt(dx)}px,${fmt(dy)}px) scale(${s.toFixed(3)});opacity:0}${pc(T - 0.7)},100%{${from}}}`,
      `.f${n}{animation:f${n} ${T}s cubic-bezier(.45,.05,.25,1) infinite}`
    )
    move.set(p, `f${n}`)
  })
  lines.forEach((_, i) => {
    const [a, b] = [starts[i], starts[i] + 0.95]
    css.push(
      `@keyframes l${i}{0%,${pc(b - 0.12)}{opacity:0}${pc(b)},${pc(out)}{opacity:1}${pc(out + 0.5)},100%{opacity:0}}`,
      `@keyframes n${i}{0%,${pc(a - 0.1)}{opacity:0}${pc(a)},${pc(b)}{opacity:1}${pc(b + 0.25)},100%{opacity:0}}`,
      `.l${i}{animation:l${i} ${T}s linear infinite}.n${i}{animation:n${i} ${T}s linear infinite}`
    )
  })
  const fly = (p: Piece) =>
    `<g class="fly ${move.get(p)}">${pieceSvg(p, "h", false)}</g>`
  const shade = (p: Piece) =>
    `<g class="l${Math.max(0, host(p))}">${shadow(p.placed, "h")}</g>`
  const list = lines
    .map((l, i) => {
      const p = PRODUCTS.get(l.productId)!
      const y = top + row * i
      const mid = y + row / 2
      return `<rect class="n${i}" x="30" y="${fmt(y + 2)}" width="400" height="${fmt(row - 4)}" rx="11" fill="${t.flash}" opacity="0"/>
      <text x="46" y="${fmt(mid + 7)}" font-size="19" font-weight="800" fill="${t.ink}">${l.count}×</text>
      <g class="l${i}" transform="translate(126 ${fmt(mid)})" fill="none" stroke="${t.ink}" stroke-linecap="round" stroke-linejoin="round"><circle r="12.5" stroke-width="1.6"/><path d="M-5.2 .4-1.6 4 5.4-3.6" stroke-width="2.6"/></g>
      <text x="172" y="${fmt(mid - 1)}" font-size="17" font-weight="800" letter-spacing="-.2" fill="${t.ink}">${esc(p.name)}</text>
      <text x="172" y="${fmt(mid + 16)}" font-size="14" fill="${t.soft}">${esc(brief(p.type))}</text>
      <text x="414" y="${fmt(mid + 6)}" font-size="18" font-weight="800" text-anchor="end" fill="${t.ink}">${money(Math.round(l.each * l.count))}</text>`
    })
    .join("")
  const foot = top + row * lines.length
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" font-family="${FONT}" role="img" aria-label="${lines.length} pieces of IKEA furniture fly from a parts list into a living room and settle where they belong">
  <style>.fly{transform-box:fill-box;transform-origin:50% 50%}${css.join("")}${still}</style>
  <defs><pattern id="g" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${t.grid}" stroke-width="1.2"/></pattern><clipPath id="c"><rect width="${W}" height="${H}" rx="24"/></clipPath>${scene.shell.defs}${[...scene.symbols.values()].join("")}</defs>
  <g clip-path="url(#c)"><rect width="${W}" height="${H}" fill="${t.bench}"/><rect width="${W}" height="${H}" fill="url(#g)"/><rect width="446" height="${H}" fill="${t.paper}"/></g>
  <path d="M446 0V${H}" stroke="${t.ink}" stroke-width="1.5"/>
  <text x="44" y="62" font-size="32" font-weight="800" letter-spacing="-1" fill="${t.ink}">In the box</text>
  ${list}
  <path d="M44 ${fmt(foot + 12)}H414" stroke="${t.ink}" stroke-width="1.5"/>
  <text x="44" y="${fmt(foot + 46)}" font-size="17" fill="${t.soft}">Real prices, real sizes</text>
  <text x="414" y="${fmt(foot + 50)}" font-size="30" font-weight="800" letter-spacing="-1" text-anchor="end" fill="${t.ink}">${money(Math.round(total))}</text>
  <g transform="translate(${fmt(at.x)} ${fmt(at.y)}) scale(${K.toFixed(4)})">${scene.shell.back}${scene.rugs.map(fly).join("")}${scene.shell.front}${scene.items
    .filter((p) => p.placed.mount === "floor")
    .map(shade)
    .join("")}${scene.items.map(fly).join("")}</g>
  <rect x=".75" y=".75" width="${W - 1.5}" height="${H - 1.5}" rx="23.5" fill="none" stroke="${t.ink}" stroke-width="1.5"/>
  </svg>`
}

function picture(
  composition: Composition,
  o: { palette: Palette; finish?: Finish; label: string }
) {
  const scene = sceneOf(composition, {
    palette: o.palette,
    uid: "r",
    quarter: bestQuarter(composition),
    ...(o.finish ? { finish: o.finish } : {}),
  })
  const { x, y, w, h } = scene.frame
  let n = 0
  const drop = (p: Piece) =>
    `<g class="d" style="animation-delay:${(0.35 + n++ * 0.11).toFixed(2)}s">${p.placed.mount === "surface" ? shadow(p.placed, "r") : ""}${pieceSvg(p, "r", false)}</g>`
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${[x, y, w, h].map(fmt).join(" ")}" width="${Math.round(w * 2.2)}" height="${Math.round(h * 2.2)}" role="img" aria-label="${esc(o.label)}">
  <style>@keyframes d{from{opacity:0;transform:translateY(-46px)}}.d{animation:d .6s cubic-bezier(.2,1.1,.3,1) both}${still}</style>
  <defs>${scene.shell.defs}${[...scene.symbols.values()].join("")}</defs>${scene.shell.back}${scene.rugs.map(drop).join("")}${scene.shell.front}${scene.items
    .filter((p) => p.placed.mount === "floor")
    .map((p) => shadow(p.placed, "r"))
    .join("")}${scene.items.map(drop).join("")}</svg>`
}

const BUDGET = {
  lean: "on a tight budget",
  balanced: "on a balanced budget",
  splurge: "with money to spend",
}
const BRIEFS: [string, Answers][] = (
  [
    [
      "movie nights",
      "living",
      "scandinavian",
      "sage",
      "balanced",
      "movie nights and gaming",
    ],
    [
      "hosting friends",
      "living",
      "bohemian",
      "terra",
      "lean",
      "hosting friends and entertaining",
    ],
    [
      "reading",
      "living",
      "industrial",
      "mono",
      "splurge",
      "reading, music and plants",
    ],
    [
      "deep sleep",
      "bedroom",
      "japandi",
      "oat",
      "balanced",
      "deep restful sleep",
    ],
    [
      "working from home",
      "bedroom",
      "modern",
      "coast",
      "lean",
      "working from home",
    ],
    [
      "a reading corner",
      "bedroom",
      "classic",
      "jewel",
      "splurge",
      "a cozy reading corner",
    ],
    [
      "long dinners",
      "kitchen",
      "scandinavian",
      "oat",
      "balanced",
      "hosting long dinners",
    ],
    [
      "quick breakfasts",
      "kitchen",
      "modern",
      "coast",
      "lean",
      "quick breakfasts at a bar",
    ],
    [
      "serious cooking",
      "kitchen",
      "industrial",
      "mono",
      "splurge",
      "serious home cooking",
    ],
  ] as const
).map(([short, room, style, palette, budget, focus]) => [
  short,
  {
    room,
    style,
    palette,
    lighting: "daylight",
    budget,
    focus,
  },
])

async function gallery() {
  const rooms = new Map<string, string[]>()
  for (const [short, answers] of BRIEFS) {
    const design = fitted(
      answers,
      await recommendInstant(answers, "roomkit-match")
    )
    const composition = compose(answers.room, design.items)
    const lines = linesOf(design, composition)
    const total = lines.reduce((s, l) => s + l.each * l.count, 0)
    const count = lines.reduce((s, l) => s + l.count, 0)
    const name = `${answers.room}-${answers.style}.svg`
    const label = `${styleLabel(answers.style)} ${roomLabel(answers.room).toLowerCase()} for ${short}`
    save(name, picture(composition, { palette: design.palette, label }))
    const rows = lines.map(({ productId, count, each }) => {
      const p = PRODUCTS.get(productId)!
      return `| ${count}× | [${p.name}](${p.url}) ${small(p.type)} | ${sizeText(p.dims)} | ${money(Math.round(each * count * 100) / 100)} |`
    })
    rooms.set(answers.room, [
      ...(rooms.get(answers.room) ?? []),
      `<details>
<summary>${styleLabel(answers.style)}, for ${short}, ${BUDGET[answers.budget]}</summary>
<br>

<img alt="${label}" src="${OUT}/${name}" width="720">

| | Piece | Size | Price |
| --- | --- | --- | ---: |
${rows.join("\n")}

**${count} pieces, ${money(Math.round(total))}.** Picked out of ${stats.products.toLocaleString("en-US")} products in ${Math.max(1, Math.round(design.engine.ms))} ms.

</details>`,
    ])
  }
  return [...rooms]
    .map(
      ([room, list]) => `<details>
<summary><b>${roomLabel(room as Answers["room"])}</b></summary>
<br>

${list.join("\n\n")}

</details>`
    )
    .join("\n\n")
}

mkdirSync(OUT, { recursive: true })
for (const theme of ["light", "dark"] as const) {
  save(`wordmark-${theme}.svg`, wordmark(THEMES[theme]))
  save(`hero-${theme}.svg`, hero(theme))
}
const [open, close] = ["<!-- rooms:start -->", "<!-- rooms:end -->"]
const readme = readFileSync("README.md", "utf8")
const rooms = await gallery()
if (readme.includes(open))
  writeFileSync(
    "README.md",
    `${readme.slice(0, readme.indexOf(open) + open.length)}\n\n${rooms}\n\n${readme.slice(readme.indexOf(close))}`
  )
else writeFileSync(`${process.env.EMPRYO_TMP ?? "."}/rooms.md`, rooms)
