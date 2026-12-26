import { existsSync, readFileSync, writeFileSync } from "node:fs"
import sharp from "sharp"

import { buildModel } from "../../lib/model"
import { draw } from "../../lib/model/draw"
import { ask, json, pool, tally, type Piece } from "./ai"
import { familiesOf, parseSpec, RULES, schemaText } from "./schema"
import {
  facts,
  read,
  shaped,
  twinsOf,
  type Entry,
  type Item,
  type Page,
} from "./specs"

const IMG = ".cache/ikea/img"
const SPECS = "data/ikea/specs.json"
const NOTES = "data/ikea/review.json"
const JUDGE = process.env.JUDGE ?? "claude-haiku-5-5"
const FIXER = process.env.FIXER ?? "claude-sonnet-5-6"
const SIZE = Number(process.env.POOL ?? 24)
const PASS = Number(process.env.PASS ?? 8)
const FREE = /^(lamp|plant|decor|bin|rack|soft|play)$/

interface Note {
  score: number
  wrong: string
  tries: number
}

const selected = read<Item[]>("data/ikea/selected.json")
const pages = new Map(
  read<Page[]>("data/ikea/pages.json").map((p) => [p.id, p])
)
const specs = read<Record<string, Entry>>(SPECS)
const notes: Record<string, Note> = existsSync(NOTES) ? read(NOTES) : {}

async function drawing(p: Item, entry: Entry) {
  const { spec, dims } = shaped(p, pages.get(p.id), entry)
  const d = draw(buildModel(spec, dims, { interior: false }), "z", {
    flat: true,
  })
  const grid = Number(/scale\(([\d.e-]+)\)/.exec(d.body)?.[1] ?? 0.1)
  const [x, y, w, h] = d.viewBox
  const line = (Math.max(w, h) / 480 / grid).toFixed(2)
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="480" height="480"><g stroke-width="${line}" stroke-linejoin="round">${d.body.replaceAll("<path ", `<path stroke-width="${line}" `)}</g></svg>`
  return sharp(Buffer.from(svg), { density: 72 })
    .resize(480, 480, { fit: "contain", background: "#ffffff" })
    .flatten({ background: "#ffffff" })
    .png()
    .toBuffer()
}

export async function pair(p: Item, entry: Entry) {
  const photo = await sharp(`${IMG}/${p.id}.jpg`)
    .resize(480, 480, { fit: "contain", background: "#ffffff" })
    .toBuffer()
  const ours = await drawing(p, entry)
  return sharp({
    create: { width: 980, height: 480, channels: 3, background: "#888888" },
  })
    .composite([
      { input: photo, left: 0, top: 0 },
      { input: ours, left: 500, top: 0 },
    ])
    .jpeg({ quality: 82 })
    .toBuffer()
}

const picture = (jpg: Buffer): Piece => ({
  type: "image_url",
  image_url: { url: `data:image/jpeg;base64,${jpg.toString("base64")}` },
})

const GRADE = `You check simplified 3D drawings of IKEA products. The left half of the picture is the product photo, the right half is our drawing of the same product, always seen from above at the front right corner. Judge only whether the drawing shows the same construction as the photo:
- the same number and arrangement of doors, drawers, shelves, compartments, cushions, slats, legs
- the same proportions between the parts (a low bench next to a tall cabinet must not be drawn equally high)
- the same type of legs, base, backrest, armrests, shade, handles
- the same colour of every main part
- nothing missing, floating, broken or added
Ignore the camera angle, shadows, textures, fine details, open doors or drawers, contents, and people. Doors that are open in the photo are drawn closed.
Score 0 to 10: 10 same product, 8 small differences nobody would notice in a room, 6 clearly wrong part or proportion, 4 or less wrong product or broken drawing.
Answer with JSON only: {"score":n,"wrong":"what has to change, at most 40 words, empty when the score is 9 or 10"}`

async function grade(p: Item, jpg: Buffer) {
  const answer = await ask(
    JUDGE,
    GRADE,
    [{ type: "text", text: `${p.name} ${p.typeName}` }, picture(jpg)],
    { tokens: 4000 }
  )
  const score = /"score"\s*:\s*(\d+(?:\.\d+)?)/.exec(answer)?.[1]
  if (!score) throw new Error(`no score in: ${answer.slice(0, 120)}`)
  const wrong = /"wrong"\s*:\s*"([\s\S]*?)"?\s*\}?[\s`]*$/.exec(answer)?.[1]
  return {
    score: Number(score),
    wrong: (wrong ?? "").replace(/["\s,}]*(<\/?\w*>?)?["\s:,}]*$/, ""),
  }
}

async function fix(p: Item, entry: Entry, jpg: Buffer, wrong: string) {
  const families = familiesOf(p.category)
  const known = facts(p, pages.get(p.id))
  const content: Piece[] = [
    {
      type: "text",
      text: "Left: the product photo. Right: how your last spec was drawn.",
    },
    picture(jpg),
  ]
  const measured = `${IMG}/${p.id}-m.jpg`
  if (existsSync(measured))
    content.push(
      { type: "text", text: "Drawing with measurements:" },
      picture(readFileSync(measured))
    )
  const free = FREE.test(entry.family)
  content.push({
    type: "text",
    text: `${known.text}\n\nYour last spec:\n${JSON.stringify(entry)}\n\nWhat a reviewer saw: ${wrong || "check every count and proportion"}\n\nCompare the drawing with the photo part by part and return the full corrected spec. Keep what is right. Give sizes of columns, rows and cells in real cm.${free ? ' If the drawing is too wide, too thin or too tall, add "size":{"w":cm,"d":cm,"h":cm} with the true overall size.' : ""}`,
  })
  const answer = await ask(
    FIXER,
    `${RULES}\n\n${schemaText(families)}`,
    content
  )
  const raw = json<{ size?: Record<string, unknown> }>(answer)
  const spec: Entry = parseSpec(raw, families)
  const size: Entry["size"] = { ...(entry.size ?? {}) }
  for (const a of ["w", "d", "h"] as const) {
    const v = Number(raw.size?.[a])
    if (
      (free || known.guess.includes(a)) &&
      Number.isFinite(v) &&
      v > 0.4 &&
      v < 600
    )
      size[a] = Math.round(v * 10) / 10
  }
  return Object.keys(size).length ? { ...spec, size } : spec
}

const BUDGET = Number(process.env.BUDGET ?? 25)
const spent = () => Object.values(tally).reduce((s, t) => s + t.cost, 0)

const save = () => {
  writeFileSync(SPECS, JSON.stringify(specs))
  writeFileSync(NOTES, JSON.stringify(notes))
}

if (process.argv[1]?.endsWith("review.ts")) {
  const only = process.env.IDS?.split(",")
  const groups = twinsOf(
    selected.filter((p) => existsSync(`${IMG}/${p.id}.jpg`) && specs[p.id]),
    pages
  )
  const firsts = groups
    .map((g) => g[0])
    .filter((p) => (only ? only.includes(p.id) : !notes[p.id]))
    .sort((a, b) => (only ? only.indexOf(a.id) - only.indexOf(b.id) : 0))
  let since = 0
  let better = 0
  const failed: string[] = []
  await pool(firsts, SIZE, async (p) => {
    try {
      let entry = specs[p.id]
      let jpg = await pair(p, entry)
      let now = await grade(p, jpg)
      const first = now.score
      let tries = 0
      while (
        now.score < PASS &&
        tries < Number(process.env.TRIES ?? 2) &&
        spent() < BUDGET
      ) {
        tries++
        const next = await fix(p, entry, jpg, now.wrong)
        const shot = await pair(p, next)
        const seen = await grade(p, shot)
        if (seen.score < now.score) continue
        entry = next
        jpg = shot
        now = seen
      }
      if (now.score > first) better++
      specs[p.id] = entry
      notes[p.id] = { ...now, tries }
    } catch (e) {
      if ((e as { fatal?: boolean }).fatal) throw e
      failed.push(`${p.id} ${p.name}: ${(e as Error).message.slice(0, 120)}`)
    }
    if (++since % 100 === 0) save()
  })
  save()
  const scores = Object.values(notes).map((n) => n.score)
  console.log(
    `${firsts.length} reviewed, ${better} improved, ${failed.length} failed, average ${(scores.reduce((a, b) => a + b, 0) / (scores.length || 1)).toFixed(2)}, below ${PASS}: ${scores.filter((s) => s < PASS).length}`
  )
  console.log(failed.slice(0, 20).join("\n"))
  console.log(JSON.stringify(tally))
}
