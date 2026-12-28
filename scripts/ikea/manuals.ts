import { execFile } from "node:child_process"
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs"
import { basename } from "node:path"
import { promisify } from "node:util"

import { pool } from "./ai"

const run = promisify(execFile)
export const DIR = ".cache/ikea/manuals"
export const INDEX = `${DIR}/index.ndjson`
const PER_SHEET = 15
const MAX_PAGES = 90
const MANUAL_ORIGIN = "https://www.ikea.com"
const MANUAL_FILE = /^[A-Za-z0-9._-]+\.pdf$/
const MANUAL_SLUG = /^[A-Za-z0-9._-]+$/

export interface Manual {
  url: string
  slug: string
  pages: number
  keep: number[]
  text: Record<number, string>
  sheets: number
}

export function slugOf(url: string) {
  let parsed: URL
  try {
    parsed = new URL(url)
  } catch {
    throw new Error("Invalid IKEA manual URL")
  }
  if (
    parsed.origin !== MANUAL_ORIGIN ||
    parsed.username ||
    parsed.password
  )
    throw new Error("Invalid IKEA manual URL")
  const filename = basename(parsed.pathname)
  if (!MANUAL_FILE.test(filename)) throw new Error("Invalid IKEA manual URL")
  const slug = filename.slice(0, -4).replace(/^.*__/, "")
  if (!MANUAL_SLUG.test(slug)) throw new Error("Invalid IKEA manual URL")
  return slug
}

export function manuals(): Map<string, Manual> {
  const out = new Map<string, Manual>()
  if (!existsSync(INDEX)) return out
  for (const line of readFileSync(INDEX, "utf8").split("\n"))
    if (line) {
      const m = JSON.parse(line) as Manual
      out.set(m.slug, m)
    }
  return out
}

const tidy = (t: string) =>
  t
    .replace(/AA-\d+-\d+(-\d+)?/g, " ")
    .replace(/© Inter IKEA Systems B\.V\.\s*\d*/g, " ")
    .replace(/\s+/g, " ")
    .trim()

async function digest(url: string): Promise<Manual> {
  const slug = slugOf(url)
  const work = `${DIR}/tmp-${slug}`
  mkdirSync(work, { recursive: true })
  const pdf = `${work}/a.pdf`
  try {
    for (let attempt = 0; ; attempt++) {
      try {
        const res = await fetch(url, {
          headers: { "user-agent": "Mozilla/5.0" },
          signal: AbortSignal.timeout(120_000),
        })
        if (!res.ok) throw new Error(String(res.status))
        writeFileSync(pdf, Buffer.from(await res.arrayBuffer()))
        break
      } catch (e) {
        if (attempt >= 3) throw e
        await new Promise((r) => setTimeout(r, 2000 * (attempt + 1)))
      }
    }
    const { stdout: info } = await run("pdfinfo", [pdf])
    const pages = Number(/Pages:\s+(\d+)/.exec(info)?.[1] ?? 0)
    const [, pw, ph] = /Page size:\s+([\d.]+) x ([\d.]+)/.exec(info) ?? []
    const { stdout: raw } = await run("pdftotext", ["-layout", pdf, "-"], {
      maxBuffer: 64e6,
    })
    const sheets = raw.split("\f")
    const text: Record<number, string> = {}
    const keep: number[] = []
    for (let p = 1; p <= pages; p++) {
      const t = tidy(sheets[p - 1] ?? "")
      const letters = t.replace(/[^\p{L}]/gu, "").length
      if (letters > 420) continue
      keep.push(p)
      text[p] = t.slice(0, 420)
    }
    const used = keep.slice(0, MAX_PAGES)
    const landscape = Number(pw) > Number(ph)
    const files = new Map<number, string>()
    let cursor = 0
    while (cursor < used.length) {
      let end = cursor
      while (end + 1 < used.length && used[end + 1] === used[end] + 1) end++
      await run("pdftoppm", [
        "-gray",
        "-jpeg",
        "-jpegopt",
        "quality=70",
        "-scale-to-x",
        landscape ? "440" : "330",
        "-scale-to-y",
        "-1",
        "-f",
        String(used[cursor]),
        "-l",
        String(used[end]),
        pdf,
        `${work}/p${used[cursor]}`,
      ])
      cursor = end + 1
    }
    for (const f of readdirSync(work)) {
      const m = /-(\d+)\.jpg$/.exec(f)
      if (m) files.set(Number(m[1]), `${work}/${f}`)
    }
    let count = 0
    for (let i = 0; i < used.length; i += PER_SHEET) {
      const batch = used.slice(i, i + PER_SHEET).filter((p) => files.has(p))
      if (!batch.length) continue
      await run("magick", [
        "montage",
        "-font",
        "/System/Library/Fonts/Supplemental/Arial Bold.ttf",
        "-pointsize",
        "15",
        "-fill",
        "#c00000",
        ...batch.flatMap((p) => ["-label", `page ${p}`, files.get(p)!]),
        "-tile",
        landscape ? "4x" : "5x",
        "-geometry",
        "+3+3",
        "-background",
        "#dddddd",
        "-quality",
        "62",
        `${DIR}/${slug}-${count++}.jpg`,
      ])
    }
    return { url, slug, pages, keep: used, text, sheets: count }
  } finally {
    rmSync(work, { recursive: true, force: true })
  }
}

if (process.argv[1]?.endsWith("manuals.ts")) {
  mkdirSync(DIR, { recursive: true })
  const pages = JSON.parse(readFileSync("data/ikea/pages.json", "utf8")) as {
    id: string
    pdfs: { url: string }[]
  }[]
  const only = process.env.IDS?.split(",")
  const have = manuals()
  const urls = new Map<string, string>()
  for (const p of pages)
    if (!only || only.includes(p.id))
      for (const x of p.pdfs) urls.set(slugOf(x.url), x.url)
  const todo = [...urls].filter(([slug]) => !have.has(slug)).map(([, u]) => u)
  console.log(`${urls.size} manuals, ${todo.length} to read`)
  const failed: string[] = []
  await pool(
    todo,
    Number(process.env.POOL ?? 8),
    async (url) => {
      try {
        const m = await digest(url)
        appendFileSync(INDEX, `${JSON.stringify(m)}\n`)
      } catch (e) {
        failed.push(`${url} ${(e as Error).message.slice(0, 100)}`)
      }
    },
    200
  )
  console.log(`${manuals().size} manuals ready, ${failed.length} failed`)
  console.log(failed.slice(0, 10).join("\n"))
}
