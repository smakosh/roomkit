import { readFileSync } from "node:fs"
import { expect, type Page } from "@playwright/test"

import { registerProducts } from "../lib/catalog"
import { composeDesign } from "../lib/home"
import { inspect } from "../lib/layout"
import type { HomeData, Product } from "../lib/types"

const catalog = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]

registerProducts(catalog)

// What is wrong with the rooms a save sends to the server.
export function flaws(body: string | null) {
  const [{ data }] = JSON.parse(body!) as [{ data: HomeData }]
  return data.rooms.flatMap((room) => {
    const r = inspect(composeDesign(room).composition)
    return [
      r.clashes,
      r.outside,
      r.blockedDoor,
      r.floating,
      r.intoCurtains,
      r.twice,
    ]
      .flat()
      .map(String)
  })
}

export const password = "correct-horse-battery-staple"
const email = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@roomkit.test`

export async function signup(page: Page, address = email()) {
  await page.goto("/signup")
  await page.getByLabel("Name").fill("E2E")
  await page.getByLabel("Email").fill(address)
  await page.getByLabel("Password").fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page).toHaveURL(/\/key$/)
  return address
}

export const GOOD_KEY = "e2e-key-that-works-0000"
export const SPENT_KEY = "e2e-key-without-credits-0000"

export async function putIn(page: Page, key: string) {
  await page.getByLabel(/LLM Gateway key|Use another key/).fill(key)
  await page.getByRole("button", { name: /Save and start|Replace/ }).click()
}

export async function enter(page: Page, key = GOOD_KEY) {
  await signup(page)
  await page.goto("/key?next=/studio?new=1")
  await putIn(page, key)
  await expect(page).toHaveURL(/\/studio\?new=1$/)
}

export async function answer(
  page: Page,
  room = /^Living room/,
  focus = /Movie nights/
) {
  const next = () =>
    page.getByRole("button", { name: "Next", exact: true }).click()
  await page.getByRole("radio", { name: room }).first().click()
  await page.getByRole("radio", { name: /Scandinavian/ }).click()
  await page.getByRole("radio", { name: /Sage & Oak/ }).click()
  await page.getByRole("radio", { name: /Bright daylight/ }).click()
  await next()
  await page.getByRole("radio", { name: focus }).first().click()
  await next()
  await page.getByRole("radio", { name: /Balanced/ }).click()
  await page.getByRole("button", { name: "Build my room" }).click()
  await expect(page.getByRole("dialog", { name: "Five questions" })).toBeHidden(
    { timeout: 60_000 }
  )
}

export async function livingRoom(page: Page, key = GOOD_KEY) {
  await enter(page, key)
  await answer(page)
  await expect(pieces(page).first()).toBeVisible()
}

export const product = (id: string) => catalog.find((p) => p.id === id)!

export async function designWith(page: Page, ids: string[]) {
  const products = ids.map((id) => ({ ...product(id), rooms: ["living"] }))
  await page.route("**/api/design", (route) =>
    route.fulfill({
      json: {
        title: "Living room",
        summary: "",
        palette: {
          wall: "#efeae0",
          floor: "#d9bb8e",
          wood: "#c9a77c",
          fabric: "#6f8d6a",
          accent: "#ffdb00",
          linen: "#efece4",
          trim: "#ffffff",
        },
        lighting: "daylight",
        items: ids.map((productId) => ({ productId, reason: "Picked." })),
        products,
        engine: { mode: "instant", model: "stub", ms: 1 },
      },
    })
  )
}

export async function furnishWith(
  page: Page,
  ids: string[],
  room = /^Living room/
) {
  await designWith(page, ids)
  await enter(page)
  await answer(page, room, /./)
  await expect(cards(page)).toHaveCount(ids.length)
}

export const JATTEBO = "ikea-s59485203"
export const TV_UNIT = "ikea-90586638"
export const TABLE = "ikea-70389356"
export const FRAME = "ikea-80528168"
export const PLANT = "ikea-40610607"
export const BED = "ikea-s09574367"
export const NIGHTSTAND = "ikea-20200456"
export const LAMP = "ikea-80321380"
export const NARROW_CABINET = "ikea-40372263"
export const WIDE_CABINET = "ikea-80265398"
export const SMALL_PLANTS = catalog
  .filter((p) => p.category === "plant" && p.dims.h < 30 && p.dims.w < 16)
  .map((p) => p.id)

export async function tourOf(page: Page) {
  const tour = page.locator("#walk")
  await expect(async () => {
    await tour.scrollIntoViewIfNeeded()
    await expect(tour.locator("canvas[data-ready=true]")).toBeVisible({
      timeout: 3_000,
    })
  }).toPass({ timeout: 45_000 })
  return tour
}

export const undo = (page: Page) =>
  page
    .getByRole("banner")
    .getByRole("button", { name: "Undo", exact: true })
    .click()
export const floors = (page: Page) =>
  page.getByRole("navigation", { name: "Floors" })
export const pieces = (page: Page) => page.locator("[data-piece]")
export const copies = (page: Page, id: string) =>
  page.locator(`[data-piece^="${id}#"]`)
export async function choose(page: Page, key: string) {
  await page.locator(`[data-piece="${key}"]`).focus()
  await page.keyboard.press("Enter")
}
export async function ask(page: Page, words: string) {
  await page.getByLabel("Ask for a change").fill(words)
  await page.getByRole("button", { name: "Send" }).click()
}
export const cards = (page: Page) => page.locator("[data-product]")
export const saved = (page: Page) =>
  expect(page.getByLabel("Saved", { exact: true })).toBeAttached({
    timeout: 20_000,
  })
export const walking = (page: Page, room: string) =>
  expect(page.getByLabel(`Walking through: ${room}`)).toBeVisible({
    timeout: 30_000,
  })
export const wholeFloor = (page: Page) =>
  page.getByRole("button", { name: "Whole floor" })
export const sidebar = (page: Page, room: string) =>
  page
    .getByRole("complementary")
    .first()
    .getByRole("button", { name: room, exact: true })
export async function shootAs(page: Page, reply: object) {
  await page.route("**/api/render", (route) => route.fulfill({ json: reply }))
  const request = page.waitForRequest("**/api/render")
  await page.getByRole("button", { name: "Take photo" }).click()
  const sent = (await request).postDataJSON() as {
    pieces: { productId: string; count: number; where: string }[]
    view: string
    answers: { room: string }
    finish?: { tints?: Record<string, string> }
  }
  await expect(page.getByRole("button", { name: "Take photo" })).toBeEnabled()
  return sent
}
export const SHOT = {
  image:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  prompt: "",
  model: "stub",
  ms: 1,
  passes: 1,
  checks: [],
  unchecked: [],
}
export const view = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "View" })
    .getByRole("button", { name, exact: true })
    .click()
