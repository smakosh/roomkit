import { readFileSync } from "node:fs"
import { expect, test, type Page } from "@playwright/test"

import type { Product } from "../lib/types"

const catalog = JSON.parse(
  readFileSync("data/ikea/catalog.json", "utf8")
) as Product[]

const password = "correct-horse-battery-staple"
const email = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@roomkit.test`

async function signup(page: Page, address = email()) {
  await page.goto("/signup")
  await page.getByLabel("Name").fill("E2E")
  await page.getByLabel("Email").fill(address)
  await page.getByLabel("Password").fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(
    page.getByRole("button", { name: "Account", exact: true })
  ).toBeVisible()
  return address
}

async function answer(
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

async function livingRoom(page: Page) {
  await signup(page)
  await page.goto("/studio?new=1")
  await answer(page)
  await expect(pieces(page).first()).toBeVisible()
}

async function furnishWith(page: Page, ids: string[]) {
  const products = ids.map((id) => ({
    ...catalog.find((p) => p.id === id)!,
    rooms: ["living"],
  }))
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
  await signup(page)
  await page.goto("/studio?new=1")
  await answer(page)
  await expect(cards(page)).toHaveCount(ids.length)
}

const JATTEBO = "ikea-s59485203"
const TV_UNIT = "ikea-90586638"
const TABLE = "ikea-70389356"
const FRAME = "ikea-80528168"
const PLANT = "ikea-40610607"

const pieces = (page: Page) => page.locator("[data-piece]")
const cards = (page: Page) => page.locator("[data-product]")
const saved = (page: Page) =>
  expect(page.getByLabel("Saved", { exact: true })).toBeVisible({
    timeout: 20_000,
  })
const walking = (page: Page, room: string) =>
  expect(page.getByLabel(`Walking through: ${room}`)).toBeVisible({
    timeout: 30_000,
  })
const wholeFloor = (page: Page) =>
  page.getByRole("button", { name: "Whole floor" })
const sidebar = (page: Page, room: string) =>
  page
    .getByRole("complementary")
    .first()
    .getByRole("button", { name: room, exact: true })
async function shootAs(page: Page, reply: object) {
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
const SHOT = {
  image:
    "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==",
  prompt: "",
  model: "stub",
  ms: 1,
  passes: 1,
  checks: [],
  unchecked: [],
}
const view = (page: Page, name: string) =>
  page
    .getByRole("group", { name: "View" })
    .getByRole("button", { name, exact: true })
    .click()

test("landing page shows the flat and leads to signup", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "flat‑packed"
  )
  await expect(
    page.getByRole("img", { name: /living room with real IKEA furniture/i })
  ).toBeVisible()
  await page.locator("#walk").scrollIntoViewIfNeeded()
  await expect(page.locator("canvas[data-ready=true]").first()).toBeVisible({
    timeout: 30_000,
  })
  await page.getByRole("link", { name: "Build my room" }).first().click()
  await expect(page).toHaveURL(/\/signup/)
})

test("signup refuses disposable and plus-sign emails, then succeeds", async ({
  page,
}) => {
  await page.goto("/signup")
  await page.getByLabel("Name").fill("E2E")
  await page.getByLabel("Email").fill("bot@mailinator.com")
  await page.getByLabel("Password").fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page.locator("p[role=alert]")).toContainText("Disposable")
  await page.getByLabel("Email").fill("bot+1@roomkit.test")
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page.locator("p[role=alert]")).toContainText("'+'")
  await signup(page)
})

test("five questions build a room that can be edited, undone and saved", async ({
  page,
}) => {
  await livingRoom(page)
  expect(await cards(page).count()).toBeGreaterThan(5)
  const piece = pieces(page)
    .filter({ hasNot: page.locator("image") })
    .nth(1)
  const key = (await piece.getAttribute("data-piece"))!
  const spot = page.locator(`[data-piece="${key}"] use`)
  const before = await spot.getAttribute("transform")
  await piece.focus()
  await page.keyboard.press("Enter")
  await expect(piece).toHaveAttribute("aria-pressed", "true")
  for (const arrow of ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"])
    if ((await spot.getAttribute("transform")) === before)
      for (let i = 0; i < 4; i++) await page.keyboard.press(`Shift+${arrow}`)
  expect(await spot.getAttribute("transform")).not.toBe(before)
  await saved(page)

  const count = await cards(page).count()
  await page
    .getByRole("button", { name: "Remove", exact: true })
    .first()
    .click()
  await expect.poll(() => cards(page).count()).toBeLessThan(count)
  await page.getByRole("button", { name: "Undo", exact: true }).click()
  await expect(cards(page)).toHaveCount(count)
  await saved(page)

  await page.getByRole("button", { name: "Add a floor" }).click()
  await expect(page.getByText("An empty floor")).toBeVisible()
  await saved(page)
  await page.reload()
  await expect(
    page.getByRole("navigation", { name: "Floors" }).getByRole("button", {
      name: "First floor",
      exact: true,
    })
  ).toBeVisible()
  await page
    .getByRole("navigation", { name: "Floors" })
    .getByRole("button", { name: "Ground floor", exact: true })
    .click()
  await expect(cards(page)).toHaveCount(count)
})

test("a piece can be swapped and another one added from the catalog", async ({
  page,
}) => {
  await livingRoom(page)
  const first = cards(page).first()
  const was = await first.getAttribute("data-product")
  await first.getByRole("button").first().click()
  await first.getByRole("button", { name: "Swap" }).click()
  const dialog = page.getByRole("dialog")
  await expect(dialog.getByRole("listitem").nth(2)).toBeVisible({
    timeout: 20_000,
  })
  await dialog.getByRole("listitem").nth(1).getByRole("button").click()
  await expect(dialog).toBeHidden()
  await expect(cards(page).first()).not.toHaveAttribute("data-product", was!)
})

test("the room opens in 3D, can be walked, and joins the whole floor", async ({
  page,
}) => {
  await livingRoom(page)
  await view(page, "3D")
  await expect(page.locator("[data-space=orbit] canvas")).toHaveAttribute(
    "data-ready",
    "true",
    { timeout: 30_000 }
  )
  await page.getByRole("button", { name: "Add a room" }).click()
  await answer(page, /^Bedroom/, /Deep sleep/)
  await view(page, "Walk")
  await expect(page.locator("[data-space=walk]")).toBeVisible()
  const shot = () => page.locator("canvas").first().screenshot()
  await page.waitForTimeout(1500)
  const still = await shot()
  await page.keyboard.down("KeyW")
  await page.waitForTimeout(500)
  await page.keyboard.up("KeyW")
  await page.keyboard.down("ArrowLeft")
  await page.waitForTimeout(500)
  await page.keyboard.up("ArrowLeft")
  expect((await shot()).equals(still)).toBe(false)
  await page.getByRole("button", { name: "Whole floor" }).click()
  await expect(page.locator("[data-space=walk] svg text")).toHaveCount(2)
  await page.getByRole("button", { name: "Leave" }).click()
  await expect(page.locator("[data-space=orbit]")).toBeVisible()
  await view(page, "Drawing")
  await expect(page.getByLabel("Floor plan")).toBeVisible()
})

test("the build guide follows the manual step by step", async ({ page }) => {
  await livingRoom(page)
  const card = cards(page).filter({
    has: page.getByRole("button", { name: /Build it in 3D/ }),
  })
  for (const i of [0, 1, 2, 3]) {
    await cards(page).nth(i).getByRole("button").first().click()
    if (await card.count()) break
  }
  await page
    .getByRole("button", { name: /Build it in 3D/ })
    .first()
    .click()
  const guide = page.getByRole("dialog", { name: /^Build / })
  await expect(guide).toBeVisible()
  await expect(guide.getByText(/^1\/\d+$/)).toBeVisible()
  await guide.getByRole("button", { name: "Next step" }).click()
  await expect(guide.getByText(/^2\/\d+$/)).toBeVisible()
  await expect(
    guide.getByRole("link", { name: /IKEA manual/ }).first()
  ).toHaveAttribute("href", /ikea\.com\/.+\.pdf/)
  await guide.getByRole("button", { name: "Previous step" }).click()
  await expect(guide.getByText(/^1\/\d+$/)).toBeVisible()
  await page.keyboard.press("Escape")
  await expect(guide).toBeHidden()
})

test("typed requests change the room", async ({ page }) => {
  await livingRoom(page)
  const reply = (actions: object[], text: string) =>
    page.route("**/api/voice", (route) =>
      route.fulfill({
        json: {
          transcript: "x",
          reply: text,
          actions,
          products: [],
          model: "stub",
          ms: 1,
        },
      })
    )
  await reply(
    [
      { type: "texture", surface: "floor", texture: "checker" },
      { type: "paint", surface: "wall", color: "#8c9a83" },
    ],
    "Checkered floor and sage walls."
  )
  await page.getByLabel("Ask for a change").fill("Checkered floor, sage walls")
  await page.getByRole("button", { name: "Send" }).click()
  await expect(page.getByText("Checkered floor and sage walls.")).toBeVisible()
  await page.getByRole("tab", { name: "Room" }).click()
  await expect(
    page.getByRole("button", { name: "Checks", exact: true })
  ).toHaveAttribute("aria-pressed", "true")
  await saved(page)
})

test("the photo is taken from the 3D view with every piece listed", async ({
  page,
}) => {
  await livingRoom(page)
  await page.route("**/api/render", (route) =>
    route.fulfill({ status: 502, json: { error: "stubbed" } })
  )
  await page.getByRole("tab", { name: "Photo" }).click()
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 30_000,
  })
  const request = page.waitForRequest("**/api/render")
  await page.getByRole("button", { name: "Take photo" }).click()
  const sent = (await request).postDataJSON()
  expect(sent.view).toMatch(/^data:image\/jpeg;base64,/)
  expect(sent.view.length).toBeGreaterThan(20_000)
  expect(sent.pieces.length).toBeGreaterThan(5)
  await expect(page.getByText("stubbed")).toBeVisible()
})

test("the photo shows one room, lists only what is in the frame and says what was not checked", async ({
  page,
}) => {
  await furnishWith(page, [JATTEBO, TV_UNIT, TABLE, FRAME, PLANT])
  await page.unroute("**/api/design")
  await page.getByRole("button", { name: "Add a room" }).click()
  await answer(page, /^Bedroom/, /Deep sleep/)
  await sidebar(page, "Living room").click()
  await view(page, "3D")
  await wholeFloor(page).click()
  await expect(wholeFloor(page)).toHaveAttribute("aria-pressed", "true")

  await page.getByRole("tab", { name: "Photo" }).click()
  await expect(wholeFloor(page)).toHaveAttribute("aria-pressed", "false")
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 30_000,
  })
  const first = await shootAs(page, {
    ...SHOT,
    checks: [
      { productId: JATTEBO, ok: true, note: "matches" },
      { productId: TABLE, ok: false, note: "legs are too thin" },
    ],
    unchecked: [FRAME],
  })
  expect(first.answers.room).toBe("living")
  expect(first.pieces.map((p) => p.productId).sort()).toEqual(
    ["fx-tv", JATTEBO, TV_UNIT, TABLE, FRAME, PLANT].sort()
  )
  await expect(
    page.getByText("1 of 2 checked pieces match their IKEA photo")
  ).toBeVisible()
  await expect(page.getByText(/Not checked: SANNAHED/)).toBeVisible()

  await page.getByRole("tab", { name: "Pieces" }).click()
  await expect(wholeFloor(page)).toHaveAttribute("aria-pressed", "true")
  await wholeFloor(page).click()
  const frame = page.locator(`[data-product="${FRAME}"]`)
  await frame.getByRole("button").first().click()
  await frame.getByRole("button", { name: "Turn", exact: true }).click()
  await page.getByRole("tab", { name: "Photo" }).click()
  const second = await shootAs(page, { ...SHOT, unchecked: [JATTEBO, TABLE] })
  expect(second.pieces.map((p) => p.productId)).toContain(JATTEBO)
  expect(second.pieces.map((p) => p.productId)).not.toContain(FRAME)
  await expect(
    page.getByText(/The check didn’t work for this photo/)
  ).toBeVisible()
})

test("walking stays in the room you pick, on every floor and in shared homes", async ({
  page,
  browser,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await livingRoom(page)
  await page.getByRole("button", { name: "Add a room" }).click()
  await answer(page, /^Bathroom/, /./)
  await view(page, "Walk")
  await walking(page, "Bathroom")
  await sidebar(page, "Living room").click()
  await walking(page, "Living room")
  await sidebar(page, "Bathroom").click()
  await walking(page, "Bathroom")
  await wholeFloor(page).click()
  await expect(page.locator("[data-space=walk] svg text")).toHaveCount(2)
  await walking(page, "Bathroom")
  await wholeFloor(page).click()
  await walking(page, "Bathroom")
  await wholeFloor(page).click()
  await sidebar(page, "Living room").click()
  await walking(page, "Living room")

  await page.getByRole("button", { name: "Add a floor" }).click()
  await page.getByRole("button", { name: "Furnish a room" }).click()
  await answer(page, /^Home office/, /./)
  const floor = (name: string) =>
    page
      .getByRole("navigation", { name: "Floors" })
      .getByRole("button", { name, exact: true })
      .click()
  await view(page, "Walk")
  await walking(page, "Home office")
  await floor("Ground floor")
  await walking(page, "Living room")
  await wholeFloor(page).click()
  await floor("First floor")
  await walking(page, "Home office")
  await saved(page)

  await page.getByRole("button", { name: "Share" }).click()
  await page.getByRole("menuitem", { name: /Copy a link/ }).click()
  await expect(page.getByText(/Link copied/)).toBeVisible()
  const href = new URL(
    await page.evaluate(() => navigator.clipboard.readText())
  ).pathname
  const anon = await browser.newContext()
  const guest = await anon.newPage()
  const errors: string[] = []
  guest.on("pageerror", (e) => errors.push(e.message))
  await guest.goto(href)
  await expect(guest.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 30_000,
  })
  await guest.waitForTimeout(1500)
  expect(errors).toEqual([])
  const canvas = guest.locator("[data-space] canvas")
  const all = await canvas.screenshot()
  await guest.getByRole("button", { name: "Bathroom", exact: true }).click()
  await guest.waitForTimeout(1500)
  expect((await canvas.screenshot()).equals(all)).toBe(false)
  await view(guest, "Walk")
  await walking(guest, "Bathroom")
  await guest.getByRole("button", { name: "Living room", exact: true }).click()
  await walking(guest, "Living room")
  await guest.getByRole("button", { name: "First floor", exact: true }).click()
  await walking(guest, "Home office")
  await anon.close()
})

test("changing the country changes prices and links", async ({ page }) => {
  await livingRoom(page)
  await page.getByRole("combobox", { name: "IKEA country" }).click()
  await page.getByRole("option", { name: /United Kingdom/ }).click()
  await expect(cards(page).filter({ hasText: "£" }).first()).toBeVisible({
    timeout: 30_000,
  })
})

test("a shared home is public and has a preview image", async ({
  page,
  browser,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  await livingRoom(page)
  await saved(page)
  await page.getByRole("button", { name: "Share" }).click()
  await page.getByRole("menuitem", { name: /Copy a link/ }).click()
  await expect(page.getByText(/Link copied/)).toBeVisible()
  const href = new URL(
    await page.evaluate(() => navigator.clipboard.readText())
  ).pathname
  expect(href).toMatch(/^\/h\//)

  const anon = await browser.newContext()
  const guest = await anon.newPage()
  await guest.goto(href)
  await expect(guest.getByRole("heading", { level: 1 })).toContainText(
    "My home"
  )
  await expect(guest.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 30_000,
  })
  const og = await guest.request.get(`${href}/opengraph-image`)
  expect(og.status()).toBe(200)
  expect(og.headers()["content-type"]).toContain("image/")
  expect((await og.body()).length).toBeGreaterThan(20_000)
  const html = await (await guest.request.get(href)).text()
  expect(html).toMatch(/property="og:image" content="https?:\/\/[^"]+\/h\//)
  await anon.close()

  await page.getByRole("button", { name: "Share" }).click()
  await page.getByRole("menuitem", { name: "Stop sharing" }).click()
  await expect(page.getByText("Only you can see it now")).toBeVisible()
  const again = await browser.newContext()
  expect((await again.request.get(href)).status()).toBe(404)
  await again.close()
})

test("auth ?next= rejects protocol-relative open redirects", async ({
  page,
}) => {
  await signup(page)
  await page.goto("/login?next=//evil.example/phish")
  await expect(page).toHaveURL(`${new URL(page.url()).origin}/`)
  await page.goto("/signup?next=/\\evil.example")
  await expect(page).toHaveURL(`${new URL(page.url()).origin}/`)
  await page.goto("/login?next=/homes")
  await expect(page).toHaveURL(/\/homes$/)
})

test("auth form never resends a consumed captcha token", async ({ page }) => {
  const seen: (string | null)[] = []
  await page.route("**/api/auth/sign-in/email", (route) => {
    seen.push(route.request().headers()["x-captcha-response"] ?? null)
    route.fulfill({
      status: 401,
      contentType: "application/json",
      body: JSON.stringify({ message: "Invalid email or password" }),
    })
  })
  await page.goto("/login")
  await page.getByLabel("Email").fill("nobody@roomkit.test")
  await page.getByLabel("Password").fill("wrong-password-123")
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.locator("p[role=alert]")).toContainText("Invalid email")
  await page.getByRole("button", { name: "Sign in" }).click()
  await expect(page.locator("p[role=alert]")).toContainText("Invalid email")
  expect(seen).toHaveLength(2)
  expect(new Set(seen.filter(Boolean)).size).toBe(seen.filter(Boolean).length)
})

test("what's new and the journal render", async ({ page }) => {
  await page.goto("/changelog")
  await expect(
    page.getByRole("heading", { name: /Walk through it/ }).first()
  ).toBeVisible()
  await page.goto("/blog")
  await page.getByRole("link", { name: /How Roomkit draws/ }).click()
  await expect(page.locator("article h2").first()).toBeVisible()
})
