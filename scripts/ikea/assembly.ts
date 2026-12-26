import { existsSync, readFileSync, writeFileSync } from "node:fs"
import { z } from "zod"

import {
  FROM,
  HARDWARE,
  POSES,
  TOOLS,
  type Manual as Plan,
} from "../../lib/assembly/types"
import { buildModel } from "../../lib/model"
import type { Part } from "../../lib/model/types"
import { ask, json, picture, pool, tally, type Piece } from "./ai"
import { DIR, manuals, slugOf, type Manual } from "./manuals"
import { sizeOf } from "./measure"
import { read, tidy, twinsOf, type Entry, type Item, type Page } from "./specs"

export const PLANS = process.env.OUT ?? "data/ikea/assembly.json"
const MODEL = process.env.MODEL ?? "gpt-6.1-terra"
const QUICK = process.env.QUICK ?? "gpt-6-luna"
const EFFORT = process.env.EFFORT ?? "low"
const LIGHT = new Set([
  "lamp-table",
  "lamp-floor",
  "lamp-ceiling",
  "lamp-wall",
  "curtain",
  "wall-art",
  "basket",
  "mirror",
  "audio",
  "bin",
  "parasol",
  "appliance",
  "sink",
  "stove",
  "hood",
  "fridge",
  "wall-shelf",
  "laundry",
  "decor",
  "plant",
  "play",
])
const SIZE = Number(process.env.POOL ?? 24)
const MAX_SHEETS = 9

const base = (id: string) => id.replace(/-\d+$/, "")

function where(p: Part, size: readonly [number, number, number]) {
  const word = (v: number, half: number, [lo, mid, hi]: string[]) =>
    v < -half * 0.34 ? lo : v > half * 0.34 ? hi : mid
  const [W, H, D] = size
  return [
    word(p.at[1] - H / 2, H / 2, ["low", "", "high"]),
    word(p.at[0], W / 2, ["left", "", "right"]),
    word(p.at[2], D / 2, ["back", "", "front"]),
  ]
    .filter(Boolean)
    .join(" ")
}

export function partList(parts: Part[], [w, d, h]: [number, number, number]) {
  const loose = parts.filter((p) => !p.group)
  const groups = new Map<string, Part[]>()
  for (const p of parts)
    if (p.group) groups.set(p.group, [...(groups.get(p.group) ?? []), p])
  const byBase = new Map<string, Part[]>()
  for (const p of loose)
    byBase.set(base(p.id), [...(byBase.get(base(p.id)) ?? []), p])
  const lines = [...byBase.values()].map((list) =>
    list.length === 1
      ? `${list[0].id} = ${list[0].label} (${where(list[0], [w, h, d]) || "middle"})`
      : list.length > 14
        ? `${base(list[0].id)} = ${list.length} × ${list[0].label}`
        : `${base(list[0].id)} = ${list.length} × ${list[0].label}: ${list
            .map((p) => `${p.id} ${where(p, [w, h, d]) || "middle"}`)
            .join(", ")}`
  )
  const kinds = new Map<string, string[]>()
  for (const [name, list] of groups) {
    const inside = [...new Set(list.map((p) => base(p.id)))].join(", ")
    const key = `${base(name)}|${inside}`
    kinds.set(key, [...(kinds.get(key) ?? []), name])
  }
  for (const [key, names] of kinds) {
    const [, inside] = key.split("|")
    lines.push(
      `${names.join(", ")} = ${names.length} × unit made of: ${inside}`
    )
  }
  return lines.join("\n")
}

export function resolve(ref: string, parts: Part[]): string[] {
  const [head, tail] = ref.trim().split(".")
  const star = (s: string) =>
    new RegExp(
      `^${s.replace(/[.+?^${}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*")}$`
    )
  const h = star(head)
  if (tail) {
    const t = star(tail)
    return parts
      .filter(
        (p) =>
          p.group && h.test(p.group) && (t.test(p.id) || t.test(base(p.id)))
      )
      .map((p) => p.id)
  }
  const exact = parts.filter((p) => p.id === head)
  const same = parts.filter((p) => !p.group && base(p.id) === head)
  if (same.length > 1 && exact.length) return same.map((p) => p.id)
  if (exact.length) return [head]
  const group = parts.filter((p) => p.group && h.test(p.group))
  if (group.length) return group.map((p) => p.id)
  return parts
    .filter((p) => h.test(p.id) || h.test(base(p.id)))
    .map((p) => p.id)
}

const RULES = `You read IKEA assembly manuals and turn them into data that drives a 3D assembly animation. You get contact sheets of the manual's pages (the red label under each page is its page number), the text printed on each page (step numbers, article numbers, counts), and the parts of our 3D model of the finished product.

Answer with ONE JSON object and nothing else:
{"people":1|2,"minutes":realistic total,"tools":[T...],"hardware":[{"code":"article number printed next to it","kind":K,"n":total count}],
"steps":[{"m":manual number,"page":the red page label under the page the step is on,"no":"step number(s) in the manual","title":"max 6 words","text":"one sentence, max 24 words","parts":[part refs],"hw":[["article number",count]],"tool":T,"pose":P,"from":F,"two":true only if two people are drawn,"note":"max 14 words, only for a real warning in the drawing"}]}

T: ${TOOLS.join(", ")}.
K: ${HARDWARE.join(", ")}.
P, how the unfinished product lies in the drawing of that step: "upright", "back" (lying on its back), "front" (lying face down), "side" (lying on its left or right side), "down" (upside down).
F, the side of the FINISHED product the new parts come from: ${FROM.join(", ")}.

Rules:
- Follow the manual exactly: same order, same numbers, one entry per numbered step. Merge neighbours only when they repeat the same action or only prepare hardware. At most 34 entries.
- "parts" lists the model parts that appear for the first time in that step. Every model part must appear in exactly one step. A ref is a part id, a base name for all copies ("shelf"), a unit name for everything in it ("drawer-2"), a wildcard ("drawer-*"), or some parts of a unit ("drawer-*.drawer-side").
- Our model may have fewer or slightly different parts than the manual. Map each to its closest match. Steps that only add hardware or turn the product have an empty "parts".
- Hardware counts come from the drawing and the page text. When two article numbers are printed for the same piece, use the first. Never invent article numbers.
- Skip pages that are only warnings, languages, or parts overviews, but do read the hardware overview for "hardware".
- Wall anchoring steps belong in the list. Put loose cushions, covers and mattresses last.
- Write plain, friendly instructions in English. Say what goes where, not what the drawing looks like.`

const num = z.coerce.number().catch(0)
const shape = z.object({
  people: z.coerce.number().catch(1),
  minutes: z.coerce.number().catch(20),
  tools: z.array(z.string()).catch([]),
  hardware: z
    .array(z.object({ code: z.coerce.string(), kind: z.string(), n: num }))
    .catch([]),
  steps: z
    .array(
      z.object({
        m: num,
        page: num,
        no: z.coerce.string().catch(""),
        title: z.string(),
        text: z.string(),
        parts: z.array(z.string()).catch([]),
        hw: z.array(z.tuple([z.coerce.string(), num])).catch([]),
        tool: z.string().optional().catch(undefined),
        pose: z.string().catch("upright"),
        from: z.string().catch("top"),
        two: z.boolean().optional().catch(undefined),
        note: z.string().optional().catch(undefined),
      })
    )
    .min(1),
})

const oneOf = <T extends string>(list: readonly T[], v: unknown, or: T): T =>
  list.includes(v as T) ? (v as T) : or

function settle(raw: unknown, parts: Part[], count: number) {
  const parsed = shape.parse(raw)
  const taken = new Set<string>()
  let unknown = 0
  let refs = 0
  const steps: Plan["steps"] = parsed.steps.map((s) => {
    const ids: string[] = []
    for (const ref of s.parts) {
      refs++
      const found = resolve(ref, parts)
      if (!found.length) unknown++
      for (const id of found)
        if (!taken.has(id)) {
          taken.add(id)
          ids.push(id)
        }
    }
    return {
      m: Math.min(count, Math.max(1, Math.round(s.m) || 1)),
      page: Math.max(1, Math.round(s.page) || 1),
      no: s.no.slice(0, 12),
      title: s.title.slice(0, 60),
      text: s.text.slice(0, 220),
      parts: ids,
      hw: s.hw
        .filter(([, n]) => n > 0)
        .map(([c, n]): [string, number] => [c.trim(), Math.round(n)])
        .slice(0, 6),
      ...(s.tool && (TOOLS as readonly string[]).includes(s.tool)
        ? { tool: s.tool as (typeof TOOLS)[number] }
        : {}),
      pose: oneOf(POSES, s.pose, "upright"),
      from: oneOf(FROM, s.from, "top"),
      ...(s.two ? { two: true } : {}),
      ...(s.note?.trim() ? { note: s.note.trim().slice(0, 120) } : {}),
    }
  })
  return {
    plan: {
      people: parsed.people >= 2 ? 2 : 1,
      minutes: Math.min(600, Math.max(2, Math.round(parsed.minutes))),
      tools: [...new Set(parsed.tools)].filter(
        (t): t is (typeof TOOLS)[number] =>
          (TOOLS as readonly string[]).includes(t)
      ),
      hardware: parsed.hardware
        .filter((h) => h.n > 0)
        .map((h) => ({
          code: h.code.trim(),
          kind: oneOf(HARDWARE, h.kind, "other"),
          n: Math.round(h.n),
        }))
        .slice(0, 40),
      steps,
    } satisfies Plan,
    missing: parts.filter((p) => !taken.has(p.id)).map((p) => p.id),
    unknown: refs ? unknown / refs : 0,
  }
}

export function adopt<T extends Plan>(
  plan: T,
  missing: string[],
  parts: Part[]
): T {
  const byId = new Map(parts.map((p) => [p.id, p]))
  const home = new Map<string, number>()
  plan.steps.forEach((s, i) => s.parts.forEach((id) => home.set(id, i)))
  for (const id of missing) {
    const part = byId.get(id)!
    const kin = (test: (p: Part) => boolean) => {
      let last = -1
      for (const [other, i] of home)
        if (test(byId.get(other)!)) last = Math.max(last, i)
      return last
    }
    let at = part.group ? kin((p) => p.group === part.group) : -1
    if (at < 0) at = kin((p) => base(p.id) === base(id))
    if (at < 0 && part.group)
      at = kin((p) => Boolean(p.group) && base(p.group!) === base(part.group!))
    if (at < 0) {
      const near = [...home]
        .map(([other, i]) => {
          const q = byId.get(other)!
          return [Math.hypot(...q.at.map((v, k) => v - part.at[k])), i] as const
        })
        .sort((a, b) => a[0] - b[0])[0]
      at = near ? near[1] : plan.steps.length - 1
    }
    plan.steps[at].parts.push(id)
    home.set(id, at)
  }
  return plan
}

const numbers = (text = "") =>
  text
    .split(" ")
    .filter((t) => /^(\d{5,8}|\d{1,3}x)$/.test(t))
    .join(", ")

export async function plan(
  p: Item,
  page: Page,
  spec: Entry,
  books: Manual[],
  model = MODEL
): Promise<Plan> {
  const { dims } = sizeOf(p, page.measures)
  const size = { ...dims, ...(spec.size ?? {}) }
  const { parts } = buildModel(spec, size)
  const content: Piece[] = []
  let left = MAX_SHEETS
  for (const [i, b] of books.entries()) {
    const share = Math.max(1, Math.ceil(left / (books.length - i)))
    const show = Math.min(b.sheets, share)
    left -= show
    const label = page.pdfs.find((x) => slugOf(x.url) === b.slug)?.label ?? ""
    content.push({
      type: "text",
      text: `Manual ${i + 1}: ${label}, ${b.pages} pages. Printed on the pages:\n${b.keep
        .slice(0, show * 15)
        .filter((n) => numbers(b.text[n]))
        .map((n) => `page ${n}: ${numbers(b.text[n])}`)
        .join("\n")
        .slice(0, 9000)}`,
    })
    for (let k = 0; k < show; k++)
      if (existsSync(`${DIR}/${b.slug}-${k}.jpg`))
        content.push(picture(`${DIR}/${b.slug}-${k}.jpg`))
  }
  content.push({
    type: "text",
    text: `Finished product: ${p.name} ${p.typeName}, ${size.w} × ${size.d} × ${size.h} cm.\nParts of our 3D model:\n${partList(parts, [size.w, size.d, size.h])}`,
  })
  let problem = ""
  let kept: { plan: Plan; missing: string[] } | null = null
  for (let attempt = 0; attempt < 3; attempt++) {
    const text = await ask(
      model,
      RULES,
      problem ? [...content, { type: "text", text: problem }] : content,
      { tokens: 16000, effort: EFFORT }
    )
    try {
      const got = settle(json(text), parts, books.length)
      if (!kept || got.missing.length < kept.missing.length) kept = got
      if (got.unknown < 0.25 && got.missing.length <= parts.length * 0.12) break
      problem = `Your last answer left these model parts without a step: ${got.missing.slice(0, 60).join(", ")}. Send the whole JSON again with every part in the step where the manual adds it.`
    } catch (e) {
      problem = `Your last answer was rejected: ${(e as Error).message.slice(0, 200)}. Send the corrected JSON object only.`
    }
  }
  if (!kept) throw new Error(problem)
  return adopt(kept.plan, kept.missing, parts)
}

if (process.argv[1]?.endsWith("assembly.ts")) {
  const selected = read<Item[]>("data/ikea/selected.json")
  const pages = new Map(
    read<Page[]>("data/ikea/pages.json").map((p) => [p.id, p])
  )
  const specs = read<Record<string, Entry>>(
    process.env.SPECS ?? "data/ikea/specs.json"
  )
  const books = manuals()
  const plans: Record<string, Plan & { books: string[] }> = existsSync(PLANS)
    ? JSON.parse(readFileSync(PLANS, "utf8"))
    : {}
  const only = process.env.IDS?.split(",")
  const todo = twinsOf(selected, pages)
    .map((g) => g[0])
    .filter(
      (p) =>
        specs[p.id] &&
        (only ? only.includes(p.id) : !plans[p.id]) &&
        pages.get(p.id)!.pdfs.some((x) => books.has(slugOf(x.url)))
    )
    .sort((x, y) => (y.ratingCount ?? 0) - (x.ratingCount ?? 0))
  console.log(`${todo.length} products to plan with ${MODEL}`)
  const failed: string[] = []
  let since = 0
  await pool(todo, SIZE, async (p) => {
    const page = pages.get(p.id)!
    const slugs = [...new Set(page.pdfs.map((x) => slugOf(x.url)))]
    const mine = slugs
      .map((s) => books.get(s))
      .filter((b): b is Manual => Boolean(b?.sheets))
    if (!mine.length) return
    try {
      plans[p.id] = {
        ...(await plan(
          p,
          page,
          tidy(p, specs[p.id]),
          mine,
          LIGHT.has(p.category) ? QUICK : MODEL
        )),
        books: mine.map((b) => b.url),
      }
    } catch (e) {
      if ((e as { fatal?: boolean }).fatal) throw e
      failed.push(`${p.id} ${p.name}: ${(e as Error).message.slice(0, 140)}`)
    }
    if (++since % 50 === 0) writeFileSync(PLANS, JSON.stringify(plans))
  })
  writeFileSync(PLANS, JSON.stringify(plans))
  console.log(`${Object.keys(plans).length} plans, ${failed.length} failed`)
  console.log(failed.slice(0, 20).join("\n"))
  console.log(JSON.stringify(tally))
}
