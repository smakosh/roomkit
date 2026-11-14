import { execFileSync } from "node:child_process"
import { readFileSync, writeFileSync } from "node:fs"

import { expect, test, type Page } from "@playwright/test"

const password = "correct-horse-battery-staple"
const email = () =>
  `e2e-${Date.now()}-${Math.random().toString(36).slice(2, 6)}@roomkit.test`

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    SpeechSynthesis.prototype.speak = () => {}
  })
})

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

async function composeLivingRoom(page: Page) {
  await page.goto("/studio?new=1")
  await page.getByRole("radio", { name: /Living room/ }).click()
  await page.getByRole("radio", { name: /Scandinavian/ }).click()
  await page.getByRole("radio", { name: "Sage & Oak" }).click()
  await page.getByRole("radio", { name: /Golden hour/ }).click()
  await page.getByRole("radio", { name: "Movie nights" }).click()
  await page.getByRole("radio", { name: /Balanced/ }).click()
  await page.getByRole("button", { name: "Compose my room" }).click()
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    /Sage & Oak/
  )
  await expect(page.locator("[id^=product-]").first()).toBeVisible()
}

test("landing page presents the product and routes to signup", async ({
  page,
}) => {
  await page.goto("/")
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Furnish the whole home"
  )
  await expect(page.locator("svg.room-scene").first()).toBeVisible()
  await page.getByRole("link", { name: "Design my first room" }).click()
  await expect(page).toHaveURL(/\/signup/)
})

test("signup refuses disposable and plus-sign emails, then succeeds", async ({
  page,
}) => {
  await page.goto("/signup")
  await page.getByLabel("Email").fill("bot@mailinator.com")
  await page.getByLabel("Password").fill(password)
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page.locator("p[role=alert]")).toContainText("Disposable")
  await page.getByLabel("Email").fill("bot+1@roomkit.test")
  await page.getByRole("button", { name: "Create account" }).click()
  await expect(page.locator("p[role=alert]")).toContainText("'+'")
  await signup(page)
  await expect(page).toHaveURL("/")
})

test("studio composes a room, rotates a piece, adds a floor and saves", async ({
  page,
}) => {
  await signup(page)
  await composeLivingRoom(page)
  const scene = page.locator("svg.room-scene--editable")
  const uses = scene.locator("g.room-piece--product use")
  const before = await uses.evaluateAll((els) =>
    els.map((e) => e.getAttribute("href"))
  )
  const firstId = (await page
    .locator("[id^=product-]")
    .first()
    .getAttribute("id"))!.replace("product-", "")
  const piece = scene
    .locator(`g.room-piece--product:has(use[href^="#${firstId}-"])`)
    .first()
  await piece.dispatchEvent("pointerover")
  await expect(scene.locator(".room-rotate")).toBeVisible()
  await page.keyboard.press("r")
  await expect
    .poll(async () =>
      uses.evaluateAll((els) => els.map((e) => e.getAttribute("href")))
    )
    .not.toEqual(before)
  await expect(page.getByRole("button", { name: "Reset layout" })).toBeVisible()
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await expect(page).toHaveURL(/\/studio\?home=/)
  await page.getByRole("button", { name: "Add floor" }).click()
  await expect(page.getByText("Adding a room to")).toBeVisible()
  await expect(page.getByRole("button", { name: "First floor" })).toBeVisible()
  await page.getByRole("button", { name: "Whole home" }).first().click()
  await expect(page.getByRole("heading", { name: "First floor" })).toBeVisible()
  await page.reload()
  await expect(
    page.getByRole("button", { name: /Living room/ }).first()
  ).toBeVisible()

  await page
    .getByRole("button", { name: /Living room/ })
    .first()
    .click()
  await page.getByRole("button", { name: "Remove room" }).click()
  await expect(
    page.getByRole("button", { name: "Whole home 0 rooms" })
  ).toBeVisible()
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await page.reload()
  await expect(
    page.getByRole("button", { name: "Whole home 0 rooms" })
  ).toBeVisible()
  await expect(page.getByRole("button", { name: /Living room/ })).toHaveCount(0)
})

test("country switch localizes prices and links", async ({ page }) => {
  await signup(page)
  await composeLivingRoom(page)
  await page.getByRole("combobox", { name: "IKEA country" }).click()
  await page.getByRole("option", { name: /United Kingdom/ }).click()
  await expect(page.locator("a[href*='ikea.com/gb/en/']").first()).toBeVisible({
    timeout: 30_000,
  })
  await expect(
    page.locator("[id^=product-]").filter({ hasText: "£" }).first()
  ).toBeVisible()
})

test("shared home is public with a working link preview image", async ({
  page,
  browser,
}) => {
  await signup(page)
  await composeLivingRoom(page)
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await page.getByRole("switch").click()
  const link = page.locator("a[href^='/h/']").first()
  await expect(link).toBeVisible()
  const href = (await link.getAttribute("href"))!

  const anon = await browser.newContext()
  const guest = await anon.newPage()
  await guest.goto(href)
  await expect(guest.getByRole("heading", { level: 1 })).toContainText(
    "My home"
  )
  await expect(guest.locator("[id^=product-]").first()).toBeVisible()
  await expect(guest.getByRole("link", { name: /Make your own/ })).toBeVisible()
  const og = await guest.request.get(`${href}/opengraph-image`)
  expect(og.status()).toBe(200)
  expect(og.headers()["content-type"]).toContain("image/png")
  expect((await og.body()).length).toBeGreaterThan(20_000)
  const html = await (await guest.request.get(href)).text()
  const ogImage = html.match(/property="og:image" content="([^"]+)"/)?.[1]
  expect(ogImage).toMatch(/^https?:\/\/[^/]+\/h\/.+\/opengraph-image/)
  expect((await guest.request.get(ogImage!)).status()).toBe(200)
  expect(html).toMatch(/property="og:url" content="https?:\/\/[^/]+\/h\//)
  await anon.close()

  await page.getByRole("switch").click()
  await expect(page.getByText("Only you can see this home.")).toBeVisible()
  const again = await browser.newContext()
  expect((await again.request.get(href)).status()).toBe(404)
  await again.close()
})

test("assembly guide builds each piece of the room step by step in 3D", async ({
  page,
}) => {
  await signup(page)
  await composeLivingRoom(page)
  await page.getByRole("button", { name: "Assembly guide" }).click()
  const guide = page.getByTestId("assembly-guide")
  await expect(guide).toBeVisible()
  const pieces = guide.getByRole("navigation", { name: "Pieces in this room" })
  const count = await pieces.getByRole("button").count()
  expect(count).toBeGreaterThan(1)
  const figure = guide.getByRole("img", { name: /assembled step by step/ })
  await expect(figure.locator("[data-part]").first()).toBeAttached()
  await guide.getByRole("button", { name: "Pause" }).click()
  const steps = guide.getByRole("list", { name: "Steps" }).getByRole("listitem")
  await expect(steps.first()).toHaveAttribute("aria-current", "step")
  await guide.getByRole("button", { name: "Next step" }).click()
  await expect(steps.nth(1)).toHaveAttribute("aria-current", "step")
  await expect(guide.getByText(/^step 2\/\d+/)).toBeVisible()
  const before = await figure.locator("[data-part]").count()
  await page.waitForTimeout(2500)
  expect(await figure.locator("[data-part]").count()).toBeGreaterThan(before)

  const box = (await figure.boundingBox())!
  const turned = await figure.innerHTML()
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2)
  await page.mouse.down()
  await page.mouse.move(box.x + box.width / 2 + 160, box.y + box.height / 2, {
    steps: 8,
  })
  await page.mouse.up()
  expect(await figure.innerHTML()).not.toBe(turned)

  await steps.last().getByRole("button").click()
  await expect(guide.getByText(/parts · assembled/)).toBeVisible()
  const second = pieces.getByRole("button").nth(1)
  const name = (await second.locator(".font-heading").innerText()).trim()
  await second.click()
  await expect(guide.getByRole("heading")).toContainText(name)
  await expect(steps.first()).toHaveAttribute("aria-current", "step")
  await page.keyboard.press("Escape")
  await expect(guide).toBeHidden()

  await page
    .locator("[id^=product-]")
    .getByRole("button", { name: "Assembly" })
    .first()
    .click()
  await expect(guide).toBeVisible()
})

test("assembly guide holds each step under reduced motion and tours the room", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" })
  await signup(page)
  await composeLivingRoom(page)
  await page.getByRole("button", { name: "Assembly guide" }).click()
  const guide = page.getByTestId("assembly-guide")
  const readout = guide.getByText(/^step \d+\/\d+|parts · assembled$/)
  const steps = guide.getByRole("list", { name: "Steps" }).getByRole("listitem")
  await expect(readout).toHaveText(/^step 1\//)
  await page.waitForTimeout(2000)
  await expect(readout).toHaveText(/^step 1\//)
  await expect(steps.first()).toHaveAttribute("aria-current", "step")
  await expect(readout).toHaveText(/^step 2\//, { timeout: 6000 })

  const pieces = guide.getByRole("navigation", { name: "Pieces in this room" })
  await guide.getByRole("button", { name: "Pause" }).click()
  await steps.last().getByRole("button").click()
  await expect(readout).toHaveText(/parts · assembled/)
  await expect(guide.getByRole("button", { name: "Replay" })).toBeVisible()
  await guide.getByRole("button", { name: "Replay" }).click()
  await expect(readout).toHaveText(/^step 1\//)
  await expect(guide.getByRole("button", { name: "Pause" })).toBeVisible()

  await guide.getByRole("button", { name: "Pause" }).click()
  await steps.last().getByRole("button").click()
  await page.waitForTimeout(5000)
  await expect(pieces.getByRole("button").first()).toHaveAttribute(
    "data-active",
    "true"
  )
  await guide.getByRole("button", { name: "Replay" }).click()
  await steps.last().getByRole("button").click()
  await expect(pieces.getByRole("button").nth(1)).toHaveAttribute(
    "data-active",
    "true",
    { timeout: 8000 }
  )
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

test("localization failure shows a retry state instead of hanging", async ({
  page,
}) => {
  await signup(page)
  await composeLivingRoom(page)
  await page.route("**/api/localize", (route) =>
    route.fulfill({ status: 502, body: "{}" })
  )
  await page.getByRole("combobox", { name: "IKEA country" }).click()
  await page.getByRole("option", { name: /Germany/ }).click()
  await expect(page.getByText("IKEA Germany unreachable").first()).toBeVisible()
  await expect(page.getByText(/Checking IKEA/)).toHaveCount(0)
  await expect(
    page.locator("a[href*='ikea.com/de/de/search']").first()
  ).toBeVisible()
  await expect(page.locator("a[href*='ikea.com/us/en/']")).toHaveCount(0)
  await page.unroute("**/api/localize")
  await page.getByRole("button", { name: "retry" }).first().click()
  await expect(
    page.locator("a[href*='ikea.com/de/de/p/']").first()
  ).toBeVisible({
    timeout: 30_000,
  })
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

test("changelog and blog render", async ({ page }) => {
  await page.goto("/changelog")
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Changelog")
  await expect(
    page.getByText("Whole homes, rotation, 28 countries and accounts")
  ).toBeVisible()
  await page.goto("/blog")
  await page.getByRole("link", { name: /How Roomkit draws/ }).click()
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "3,000 IKEA products"
  )
  await expect(page.locator("article h2").first()).toBeVisible()
})

test("voice studio edits the room from typed requests and keeps them", async ({
  page,
}, info) => {
  await signup(page)
  await composeLivingRoom(page)
  await page.getByRole("button", { name: "Talk to the room" }).click()
  const dialog = page.getByRole("dialog")
  const scene = dialog.locator("svg.room-scene")
  const wall = () =>
    scene.evaluate((el) => (el as SVGElement).style.getPropertyValue("--wall"))
  const pieces = scene.locator("g.room-piece--product")
  const before = { wall: await wall(), pieces: await pieces.count() }
  const ask = async (text: string, turn: number) => {
    await dialog.getByLabel("Type a change").fill(text)
    await dialog.getByLabel("Type a change").press("Enter")
    await expect(
      dialog.locator('ol[aria-label="What changed"] > li')
    ).toHaveCount(turn, { timeout: 45_000 })
  }
  await ask("Paint the walls sage green and make the floor checker", 1)
  expect(await wall()).not.toBe(before.wall)
  await expect(scene.locator("pattern")).toHaveCount(1)
  await ask("Add a plant", 2)
  await expect(pieces).toHaveCount(before.pieces + 1)
  await dialog.getByRole("button", { name: "Undo" }).click()
  await expect(pieces).toHaveCount(before.pieces)
  await ask("Recolour the sofa terracotta", 3)
  await expect(scene.locator("filter")).toHaveCount(1)
  await ask("Add a plant, then undo that, then switch to night lighting", 4)
  await expect(pieces).toHaveCount(before.pieces)
  await expect(scene.locator("filter")).toHaveCount(1)
  await expect(scene.locator("pattern")).toHaveCount(1)
  await dialog.getByRole("button", { name: "Undo" }).click()
  await expect(scene.locator("filter")).toHaveCount(1)
  await dialog.getByRole("button", { name: "Done" }).click()
  await expect(dialog).toBeHidden()
  await expect(page.getByText("Saved", { exact: true })).toBeVisible({
    timeout: 20_000,
  })
  await page.reload()
  await page
    .getByRole("button", { name: /Living room/ })
    .first()
    .click()
  const saved = page.locator("svg.room-scene--editable")
  await expect(saved.locator("pattern")).toHaveCount(1)
  await expect(saved.locator("filter")).toHaveCount(1)

  await page.getByRole("tab", { name: "AI photo render" }).click()
  const render = page.waitForRequest("**/api/render")
  await page.route("**/api/render", (route) =>
    route.fulfill({ status: 502, json: { error: "stubbed" } })
  )
  await page
    .getByRole("button", { name: /Render/ })
    .first()
    .click()
  const sent = (await render).postDataJSON()
  expect(sent.finish.floor).toBe("checker")
  expect(Object.keys(sent.finish.tints)).toHaveLength(1)

  await page.getByRole("switch").click()
  const href = await page.locator("a[href^='/h/']").first().getAttribute("href")
  const og = await page.request.get(`${href}/opengraph-image`)
  expect(og.status()).toBe(200)
  expect(og.headers()["content-type"]).toContain("image/png")
  writeFileSync(info.outputPath("og.png"), await og.body())
})

test("voice studio hears a spoken request through the microphone", async ({
  page,
}, info) => {
  test.skip(process.platform !== "darwin", "needs the macOS say command")
  const clip = info.outputPath("request.wav")
  execFileSync("say", [
    "-o",
    clip,
    "--data-format=LEI16@22050",
    "Switch to night lighting",
  ])
  await page.route("**/__clip.wav", (route) =>
    route.fulfill({ contentType: "audio/wav", body: readFileSync(clip) })
  )
  await page.addInitScript(() => {
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext()
      const data = await (await fetch("/__clip.wav")).arrayBuffer()
      const source = ctx.createBufferSource()
      source.buffer = await ctx.decodeAudioData(data)
      const out = ctx.createMediaStreamDestination()
      source.connect(out)
      source.start(ctx.currentTime + 0.25)
      return out.stream
    }
  })
  await signup(page)
  await composeLivingRoom(page)
  await page.getByRole("button", { name: "Open full screen" }).click()
  const dialog = page.getByRole("dialog")
  const mic = dialog.getByRole("button", { name: "Talk to the room" })
  await mic.dblclick()
  const turn = dialog.locator('ol[aria-label="What changed"] > li')
  await expect(turn).toHaveCount(1, { timeout: 45_000 })
  await expect(turn).toContainText(/night/i)
  await expect(turn).toContainText("Lighting set to night")
  await mic.click()
  await expect(turn).toHaveCount(2, { timeout: 45_000 })
  await expect(turn.nth(1)).toContainText(/night/i)
  await dialog.getByRole("button", { name: "Done" }).click()
  await expect(page.getByRole("radio", { name: "Night" })).toBeChecked()
})
