import { expect, test, type Locator } from "@playwright/test"

import { LIMITS, PRICES_AT_ONCE } from "../lib/limits"
import {
  answer,
  ask,
  BED,
  cards,
  choose,
  copies,
  designWith,
  enter,
  flaws,
  floors,
  FRAME,
  furnishWith,
  JATTEBO,
  LAMP,
  livingRoom,
  NARROW_CABINET,
  NIGHTSTAND,
  password,
  PLANT,
  product,
  putIn,
  saved,
  shootAs,
  SHOT,
  sidebar,
  signup,
  SMALL_PLANTS,
  SPENT_KEY,
  TABLE,
  tourOf,
  TV_UNIT,
  undo,
  view,
  walking,
  wholeFloor,
  WIDE_CABINET,
} from "./studio"

test("landing page shows the flat and leads to signup", async ({ page }) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "flat‑packed"
  )
  await expect(
    page.getByRole("img", { name: /living room with real IKEA furniture/i })
  ).toBeVisible()
  await tourOf(page)
  await page.getByRole("link", { name: "Build my room" }).first().click()
  await expect(page).toHaveURL(/\/signup/)
})

test("the flat opens even when a busy page reports the scroll late", async ({
  page,
}) => {
  await page.addInitScript(() => {
    const Watcher = window.IntersectionObserver
    window.IntersectionObserver = class extends Watcher {
      constructor(
        report: IntersectionObserverCallback,
        options?: IntersectionObserverInit
      ) {
        super((entries, io) => {
          const [{ target }] = entries
          const late = { target, isIntersecting: false, intersectionRatio: 0 }
          report([late as unknown as IntersectionObserverEntry, ...entries], io)
        }, options)
      }
    }
  })
  await page.goto("/")
  await tourOf(page)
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
  await cards(page).first().getByRole("button").first().click()
  const chosen = page.locator("[data-piece][aria-pressed=true]")
  await expect(chosen).toHaveCount(1)
  const key = (await chosen.getAttribute("data-piece"))!
  const piece = page.locator(`[data-piece="${key}"]`)
  await cards(page).first().getByRole("button").first().click()
  await expect(piece).toHaveAttribute("aria-pressed", "false")
  await piece.focus()
  await page.keyboard.press("Enter")
  await expect(piece).toHaveAttribute("aria-pressed", "true")
  const spot = piece.locator("use")
  const before = await spot.getAttribute("transform")
  for (const arrow of ["ArrowLeft", "ArrowRight", "ArrowDown", "ArrowUp"])
    if ((await spot.getAttribute("transform")) === before)
      for (let i = 0; i < 4; i++) await page.keyboard.press(`Shift+${arrow}`)
  expect(await spot.getAttribute("transform")).not.toBe(before)
  await saved(page)

  const count = await cards(page).count()
  await cards(page).getByRole("button", { name: "Remove", exact: true }).click()
  await expect.poll(() => cards(page).count()).toBeLessThan(count)
  await undo(page)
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

test("undo takes you back to the floor you were on and keeps your title", async ({
  page,
}) => {
  await furnishWith(page, [JATTEBO, TABLE])
  await saved(page)
  const title = page.getByLabel("Home name")
  const floor = (name: string) =>
    floors(page).getByRole("button", { name, exact: true })
  await page.getByRole("button", { name: "Add a floor" }).click()
  await expect(floor("First floor")).toHaveAttribute("aria-pressed", "true")
  await title.fill("Casa")
  await undo(page)
  await expect(floor("First floor")).toBeHidden()
  await expect(floor("Ground floor")).toHaveAttribute("aria-pressed", "true")
  await expect(cards(page)).toHaveCount(2)
  await expect(title).toHaveValue("Casa")

  await page.getByRole("button", { name: "Add a room" }).click()
  await answer(page)
  await saved(page)
  await page.reload()
  await expect(floor("Ground floor")).toHaveAttribute("aria-pressed", "true")
  await expect(sidebar(page, "Living room 1")).toBeVisible()
  await expect(sidebar(page, "Living room 2")).toBeVisible()
  await expect(title).toHaveValue("Casa")
})

test("wherever you drop a piece, nothing ends up inside something else", async ({
  page,
}) => {
  await furnishWith(page, [
    JATTEBO,
    TV_UNIT,
    TABLE,
    PLANT,
    BED,
    NIGHTSTAND,
    LAMP,
  ])
  await saved(page)
  const found: string[] = []
  page.on("request", (r) => {
    if (r.method() === "POST" && r.url().includes("/studio"))
      found.push(...flaws(r.postData()))
  })
  const [first, second] = [JATTEBO, BED].map((id) =>
    page.locator(`[data-piece^="${id}#"]`)
  )
  const centre = async (piece: Locator) => {
    const b = (await piece.boundingBox())!
    return [b.x + b.width / 2, b.y + b.height / 2] as const
  }
  for (const [piece, target] of [
    [TABLE, first],
    [PLANT, second],
    [BED, first],
    [NIGHTSTAND, first],
    [TV_UNIT, second],
    [JATTEBO, second],
  ] as const) {
    const moved = page.locator(`[data-piece^="${piece}#"]`).first()
    const [from, to] = [await centre(moved), await centre(target)]
    await page.mouse.move(...from)
    await page.mouse.down()
    await page.mouse.move(...to, { steps: 8 })
    await page.mouse.up()
    await page.waitForTimeout(1_100)
  }
  await saved(page)
  expect(found).toEqual([])
})

test("a home stops at what can be saved and says so", async ({ page }) => {
  await furnishWith(page, SMALL_PLANTS.slice(0, LIMITS.products - 1))
  const add = page.getByRole("button", { name: "Add a piece" })
  await add.click()
  const dialog = page.getByRole("dialog", { name: "Add a piece" })
  await dialog.getByLabel("Search").fill("LACK")
  await expect(dialog.getByRole("listitem").first()).toContainText("LACK")
  await dialog.getByRole("listitem").first().getByRole("button").click()
  await expect(cards(page)).toHaveCount(LIMITS.products)
  await expect(add).toBeDisabled()
  await expect(page.getByText(/holds 30 different products/)).toBeVisible()
  await saved(page)

  const up = page.getByRole("button", { name: "Add a floor" })
  for (let n = 1; n < LIMITS.floors; n++) await up.click()
  await expect(up).toBeDisabled()
  await saved(page)
  await page.reload()
  await expect(
    floors(page).getByRole("button", {
      name: `Floor ${LIMITS.floors}`,
      exact: true,
    })
  ).toBeVisible()
  await expect(cards(page)).toHaveCount(LIMITS.products)
})

test("what stands on a piece you remove finds another place or leaves the list too", async ({
  page,
}) => {
  await furnishWith(page, [BED, NIGHTSTAND, LAMP])
  const there = (id: string) => copies(page, id)
  const remove = async (key: string) => {
    await choose(page, key)
    await page.keyboard.press("Delete")
    await expect(page.locator(`[data-piece="${key}"]`)).toHaveCount(0)
  }
  await expect(there(NIGHTSTAND)).toHaveCount(2)
  await expect(there(LAMP)).toHaveCount(2)
  await remove(`${LAMP}#2`)
  await remove(`${NIGHTSTAND}#1`)
  await expect(there(LAMP)).toHaveCount(1)
  await expect(cards(page)).toHaveCount(3)

  await remove(`${NIGHTSTAND}#2`)
  await expect(there(LAMP)).toHaveCount(0)
  await expect(cards(page)).toHaveCount(1)
  const note = page.getByText("No place left for ÅRSTID table lamp")
  await expect(note).toBeVisible()
  await page.getByRole("button", { name: "Shopping list" }).click()
  await expect(page.getByText(/^1 piece for 1 room/)).toBeVisible()
  await page.keyboard.press("Escape")
  await undo(page)
  await expect(there(LAMP)).toHaveCount(1)
  await expect(cards(page)).toHaveCount(3)
})

test("your own fridge never becomes one product too many", async ({ page }) => {
  await furnishWith(page, SMALL_PLANTS.slice(0, LIMITS.products), /^Kitchen/)
  const full = page.getByText(
    "A room holds 30 different products. Take one out first.",
    { exact: true }
  )
  await choose(page, "fx-fridge#1")
  const bubble = page.getByRole("region", { name: "Room" })
  await bubble.getByRole("button", { name: "Swap", exact: true }).click()
  await expect(full).toBeVisible()
  await expect(page.getByRole("dialog")).toBeHidden()
  await page.keyboard.press("Escape")

  await ask(page, "Give me another fridge")
  const answers = page.getByRole("status").getByRole("listitem")
  await expect(answers).toHaveText([/^A room holds 30 different products/])
  await expect(cards(page)).toHaveCount(LIMITS.products)
  await saved(page)

  const last = cards(page).last()
  await last.getByRole("button").first().click()
  await last.getByRole("button", { name: "Remove", exact: true }).click()
  await ask(page, "Give me another fridge")
  await expect(answers).toHaveText([/^Swapped Your fridge for /])
  await expect(copies(page, "fx-fridge")).toHaveCount(0)
  await expect(cards(page)).toHaveCount(LIMITS.products)
  await saved(page)
  await page.reload()
  await expect(cards(page)).toHaveCount(LIMITS.products)
})

test("a swap keeps the number and says what found no place", async ({
  page,
}) => {
  await furnishWith(page, [NARROW_CABINET], /^Kitchen/)
  await expect(copies(page, NARROW_CABINET)).toHaveCount(5)
  await page.route("**/api/products?*", (route) =>
    route.fulfill({ json: { products: [product(WIDE_CABINET)] } })
  )
  const swap = async () => {
    await cards(page).first().getByRole("button").first().click()
    await cards(page).getByRole("button", { name: "Swap" }).click()
    const dialog = page.getByRole("dialog")
    await dialog.getByRole("listitem").getByRole("button").click()
    await expect(dialog).toBeHidden()
  }
  await swap()
  const note = page.getByText("No place left for 4 × SEKTION base cabinet")
  await expect(note).toBeVisible()
  await expect(copies(page, WIDE_CABINET)).toHaveCount(1)
  await page
    .getByRole("listitem")
    .filter({ has: note })
    .getByRole("button", { name: "Undo" })
    .click()
  await expect(copies(page, NARROW_CABINET)).toHaveCount(5)
  await expect(copies(page, WIDE_CABINET)).toHaveCount(0)
})

test("what you added stays when the room is arranged again", async ({
  page,
}) => {
  await furnishWith(page, [JATTEBO, PLANT])
  await cards(page).last().getByRole("button").first().click()
  await cards(page).getByRole("button", { name: "One more" }).click()
  await expect(copies(page, PLANT)).toHaveCount(2)
  await page.getByRole("tab", { name: "Room" }).click()
  await page.getByRole("button", { name: "Arrange it for me" }).click()
  await expect(copies(page, PLANT)).toHaveCount(2)
  const width = page.getByLabel("Width in cm").getByRole("slider")
  await width.press("Home")
  await expect(page.getByText("320 × 440 cm")).toBeVisible()
  await expect(copies(page, PLANT)).toHaveCount(2)

  await page.getByRole("button", { name: "Answer the questions again" }).click()
  await page.getByRole("button", { name: /^Question 5/ }).click()
  await expect(
    page.getByRole("dialog").getByRole("slider").first()
  ).toHaveAttribute("aria-valuenow", "320")
})

test("a big home gets its local prices in several requests", async ({
  page,
}) => {
  const asked: string[][] = []
  await page.route("**/api/localize", (route) => {
    const { ids } = route.request().postDataJSON() as { ids: string[] }
    asked.push(ids)
    const price = { available: true, price: 7, currency: "GBP" }
    return ids.length > PRICES_AT_ONCE
      ? route.fulfill({ status: 400, json: { error: "Invalid request" } })
      : route.fulfill({
          json: Object.fromEntries(ids.map((id) => [id, price])),
        })
  })
  const [first, second] = [
    SMALL_PLANTS.slice(0, 30),
    SMALL_PLANTS.slice(30, 55),
  ]
  await furnishWith(page, first)
  await page.unroute("**/api/design")
  await designWith(page, second)
  await page.getByRole("button", { name: "Add a room" }).click()
  await answer(page)
  await expect(cards(page)).toHaveCount(second.length)
  await page.getByRole("combobox", { name: "IKEA country" }).click()
  await page.getByRole("option", { name: /United Kingdom/ }).click()
  await saved(page)
  await page.reload()
  await expect(cards(page).filter({ hasText: "£" })).toHaveCount(second.length)
  await sidebar(page, "Living room 1").click()
  await expect(cards(page).filter({ hasText: "£" })).toHaveCount(first.length)
  expect(new Set(asked.flat()).size).toBe(first.length + second.length)
  expect(Math.max(...asked.map((ids) => ids.length))).toBe(PRICES_AT_ONCE)
})

test("closing the tab while an edit is on its way asks first", async ({
  page,
}) => {
  await furnishWith(page, [JATTEBO, PLANT])
  await saved(page)
  await page.route("**/studio?*", async (route) => {
    if (route.request().method() === "GET") return route.continue()
  })
  await cards(page).last().getByRole("button").first().click()
  await cards(page).getByRole("button", { name: "One more" }).click()
  const asked = page.waitForEvent("dialog")
  await page.close({ runBeforeUnload: true })
  const dialog = await asked
  expect(dialog.type()).toBe("beforeunload")
  await dialog.accept()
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
  for (let i = 1; await dialog.isVisible(); i++) {
    await dialog.getByRole("listitem").nth(i).getByRole("button").click()
    await page.waitForTimeout(400)
  }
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

test("keys in the build guide leave the room behind it alone", async ({
  page,
}) => {
  await furnishWith(page, [TV_UNIT, BED])
  await cards(page).first().getByRole("button").first().click()
  const spot = page.locator("[data-piece][aria-pressed=true] use")
  const before = await spot.getAttribute("transform")
  await page.getByRole("button", { name: /Build it in 3D/ }).click()
  const guide = page.getByRole("dialog", { name: /^Build / })
  await expect(guide.getByText(/^1\/\d+$/)).toBeVisible()
  await page.keyboard.press("ArrowRight")
  await expect(guide.getByText(/^2\/\d+$/)).toBeVisible()
  await page.keyboard.press("Backspace")
  await page.keyboard.press("Escape")
  await expect(guide).toBeHidden()
  await expect(cards(page)).toHaveCount(2)
  expect(await spot.getAttribute("transform")).toBe(before)
})

test("keys in a menu leave the room alone", async ({ page }) => {
  await furnishWith(page, [TV_UNIT, BED])
  await choose(page, `${BED}#1`)
  const bed = page.locator(`[data-piece="${BED}#1"] use`)
  const before = await bed.getAttribute("transform")
  const country = page.getByRole("combobox", { name: "IKEA country" })
  await country.click()
  for (const key of ["ArrowDown", "ArrowUp", "r"])
    await page.keyboard.press(key)
  await page.keyboard.press("Escape")
  await page.getByRole("button", { name: "Account", exact: true }).click()
  await expect(page.getByRole("menu")).toBeVisible()
  for (const key of ["ArrowDown", "Delete", "Escape"])
    await page.keyboard.press(key)
  await expect(page.getByRole("menu")).toBeHidden()
  await expect(cards(page)).toHaveCount(2)
  expect(await bed.getAttribute("transform")).toBe(before)
})

test("typed requests change the room, and undo works in the middle of one", async ({
  page,
}) => {
  await livingRoom(page)
  const say = async (text: string, reply: string) => {
    await ask(page, text)
    await expect(page.getByText(reply)).toBeVisible()
  }
  const floor = (name: string) =>
    expect(page.getByRole("button", { name, exact: true })).toHaveAttribute(
      "aria-pressed",
      "true"
    )
  const wall = page.getByLabel("Your own wall colour")
  await page.getByRole("tab", { name: "Room" }).click()
  const before = await wall.inputValue()

  await say("Checkered floor, sage walls", "Checkered floor and sage walls.")
  await floor("Checks")
  await expect(wall).toHaveValue("#8c9a83")

  await say("Undo that, lay herringbone", "Back a step, with a herringbone")
  await floor("Herringbone")
  await expect(wall).toHaveValue(before)
  await page.getByRole("button", { name: "Undo", exact: true }).click()
  await expect(
    page.getByRole("button", { name: "Herringbone", exact: true })
  ).toHaveAttribute("aria-pressed", "false")
  await expect(wall).toHaveValue(before)
})

test("everyone builds on their own LLM Gateway key", async ({ page }) => {
  await signup(page)
  await expect(page).toHaveURL(/\/key$/)
  await page.goto("/studio")
  await expect(page).toHaveURL(/\/key\?next=%2Fstudio$/)

  await putIn(page, "e2e-key-nobody-knows-0000")
  await expect(page.locator("p[role=alert]")).toContainText("doesn’t know")
  await putIn(page, SPENT_KEY)
  await expect(page).toHaveURL(/\/studio$/)
  await answer(page)
  await page.getByLabel("Ask for a change").fill("Checkered floor")
  await page.getByRole("button", { name: "Send" }).click()
  await expect(page.getByText(/credits are used up/)).toBeVisible()

  await page.getByRole("button", { name: "Account", exact: true }).click()
  await page.getByRole("menuitem", { name: "LLM Gateway key" }).click()
  await expect(page.getByText(/^Ends in/)).toHaveText("Ends in 0000")
  await expect(page.getByText("$1.25 used of $20.00")).toBeVisible()
  expect(await page.content()).not.toContain(SPENT_KEY)

  await page.getByRole("button", { name: "Remove the key" }).click()
  await expect(page.getByText(/^Ends in/)).toBeHidden()
  await page.goto("/studio")
  await expect(page).toHaveURL(/\/key\?next=%2Fstudio$/)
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

test("undo keeps the photos you took", async ({ page }) => {
  await furnishWith(page, [JATTEBO, TV_UNIT, TABLE, FRAME, PLANT])
  const last = cards(page).last()
  await last.getByRole("button").first().click()
  await last.getByRole("button", { name: "Remove", exact: true }).click()
  await expect(cards(page)).toHaveCount(4)
  const photo = page.getByRole("tab", { name: /^Photo/ })
  await photo.click()
  await expect(page.locator("canvas[data-ready=true]")).toBeVisible({
    timeout: 30_000,
  })
  await shootAs(page, SHOT)
  await expect(photo).toHaveText(/1$/)
  await undo(page)
  await expect(photo).toHaveText(/1$/)
  await page.getByRole("tab", { name: /^Pieces/ }).click()
  await expect(cards(page)).toHaveCount(5)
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

test("a new home keeps the country you pick, its prices and your last edit", async ({
  page,
}) => {
  await livingRoom(page)
  await saved(page)
  const all = await cards(page).count()
  const card = cards(page).first()
  await card.getByRole("button").first().click()
  await card.getByRole("button", { name: "Remove", exact: true }).click()
  await expect.poll(() => cards(page).count()).toBeLessThan(all)
  const count = await cards(page).count()
  const country = page.getByRole("combobox", { name: "IKEA country" })
  const refreshed = page.waitForResponse(
    (r) => r.request().method() === "POST" && r.url().includes("/studio")
  )
  await country.click()
  await page.getByRole("option", { name: /United Kingdom/ }).click()
  await (await refreshed).finished()
  await expect(cards(page).filter({ hasText: "£" }).first()).toBeVisible({
    timeout: 30_000,
  })
  await saved(page)
  await expect(country).toHaveText(/United Kingdom/)
  await expect(
    page.getByRole("banner").getByRole("button", { name: "Undo", exact: true })
  ).toBeEnabled()
  await page.reload()
  await expect(country).toHaveText(/United Kingdom/)
  await expect(cards(page)).toHaveCount(count)
})

test("a save that lands while you leave does not hold you back", async ({
  page,
}) => {
  const hold = async (url: string, method: string) => {
    let open = () => {}
    const opened = new Promise<void>((done) => (open = done))
    await page.route(url, async (route) => {
      if (route.request().method() === method) await opened
      await route.continue()
    })
    return open
  }
  await enter(page)
  const land = await hold("**/studio?*", "POST")
  const arrive = await hold("**/key?*", "GET")
  const sent = page.waitForRequest(
    (r) => r.method() === "POST" && r.url().includes("/studio?")
  )
  await answer(page)
  const save = (await sent).response()
  await page.getByRole("button", { name: "Account", exact: true }).click()
  await page.getByRole("menuitem", { name: "LLM Gateway key" }).click()
  land()
  await (await save)?.finished()
  await page.waitForTimeout(400)
  arrive()
  await expect(page.getByText(/^Ends in/)).toBeVisible()
  await expect(page).toHaveURL(/\/key$/)
  await page.getByRole("button", { name: "Remove the key" }).click()
  await expect(page.getByText(/^Ends in/)).toBeHidden()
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
  expect(og.headers()["content-type"]).toBe("image/jpeg")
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

test("pages built ahead of time still know who is signed in", async ({
  page,
}) => {
  await signup(page)
  await page.goto("/")
  const account = page.getByRole("button", { name: "Account" })
  await expect(account).toBeVisible()
  await expect(
    page.getByRole("link", { name: "Build my room" }).first()
  ).toHaveAttribute("href", "/studio")
  await page.goto("/changelog")
  await account.click()
  await page.getByRole("menuitem", { name: "Sign out" }).click()
  await expect(page.getByRole("link", { name: "Start building" })).toBeVisible()
  await page.goto("/studio")
  await expect(page).toHaveURL(/\/login\?next=/)
  await expect(
    page.getByRole("link", { name: "Create an account" })
  ).toHaveAttribute("href", "/signup?next=%2Fstudio")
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
