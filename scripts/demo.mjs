// Records docs/roomkit-demo.mp4 against a running dev server.
// Usage: DEMO_EMAIL=... DEMO_PASSWORD=... node scripts/demo.mjs [base-url]
import { execSync } from "node:child_process"
import { mkdirSync, readdirSync, renameSync, rmSync } from "node:fs"
import { chromium } from "@playwright/test"

const BASE = process.argv[2] ?? "http://localhost:3000"
const EMAIL = process.env.DEMO_EMAIL
const PASSWORD = process.env.DEMO_PASSWORD
if (!EMAIL || !PASSWORD) throw new Error("Set DEMO_EMAIL and DEMO_PASSWORD")

const size = { width: 1440, height: 900 }
rmSync("/tmp/roomkit-demo", { recursive: true, force: true })
mkdirSync("/tmp/roomkit-demo", { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: size,
  deviceScaleFactor: 1,
  recordVideo: { dir: "/tmp/roomkit-demo", size },
})
const page = await context.newPage()
const pause = (ms) => page.waitForTimeout(ms)

async function glide(locator, steps = 18) {
  const box = await locator.boundingBox()
  if (!box) return
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, {
    steps,
  })
}
async function tap(locator, wait = 700) {
  await glide(locator)
  await pause(250)
  await locator.click()
  await pause(wait)
}
async function scrollTo(y, ms = 1200) {
  await page.evaluate(
    ([y, ms]) =>
      new Promise((done) => {
        const start = window.scrollY
        const t0 = performance.now()
        const step = (t) => {
          const k = Math.min(1, (t - t0) / ms)
          const e = k < 0.5 ? 2 * k * k : -1 + (4 - 2 * k) * k
          window.scrollTo(0, start + (y - start) * e)
          if (k < 1) requestAnimationFrame(step)
          else done()
        }
        requestAnimationFrame(step)
      }),
    [y, ms]
  )
}
async function answer(room, style, palette, mood, focus, budget) {
  await tap(page.getByRole("radio", { name: new RegExp(room) }), 500)
  await tap(page.getByRole("radio", { name: new RegExp(style) }), 500)
  await tap(page.getByRole("radio", { name: palette }), 500)
  await tap(page.getByRole("radio", { name: new RegExp(mood) }), 500)
  await tap(page.getByRole("radio", { name: focus }), 300)
  await tap(page.getByRole("radio", { name: new RegExp(budget) }), 300)
  await tap(page.getByRole("button", { name: "Compose my room" }), 0)
  await page.locator("[id^=product-]").first().waitFor()
  await pause(2600)
}

// 1. Landing
await page.goto(BASE)
await page.locator("svg.room-scene").first().waitFor()
await pause(2200)
await scrollTo(760, 1600)
await pause(1400)
await scrollTo(1500, 1600)
await pause(1200)
await scrollTo(0, 900)
await pause(400)

// 2. Sign in
await tap(page.getByRole("link", { name: "Sign in" }), 900)
await page.getByLabel("Email").pressSequentially(EMAIL, { delay: 35 })
await page.getByLabel("Password").pressSequentially(PASSWORD, { delay: 35 })
await tap(page.getByRole("button", { name: "Sign in" }), 0)
await page.getByRole("button", { name: "Account", exact: true }).waitFor()
await pause(800)

// 3. New home, first room
await page.goto(`${BASE}/studio?new=1`)
await page.getByRole("radio", { name: /Living room/ }).waitFor()
await pause(1200)
await answer(
  "Living room",
  "Scandinavian",
  "Sage & Oak",
  "Golden hour",
  "Movie nights",
  "Balanced"
)

// rotate a piece with the handle, then drag one
const scene = page.locator("svg.room-scene--editable")
const firstId = (
  await page.locator("[id^=product-]").first().getAttribute("id")
).replace("product-", "")
const piece = scene
  .locator(`g.room-piece--product:has(use[href^="#${firstId}-"])`)
  .first()
await glide(piece, 24)
await piece.dispatchEvent("pointerover")
await pause(700)
await tap(scene.locator(".room-rotate"), 900)
await piece.dispatchEvent("pointerover")
await pause(500)
await tap(scene.locator(".room-rotate"), 900)
const box = await piece.boundingBox()
if (box) {
  await page.mouse.move(box.x + box.width / 2, box.y + box.height * 0.6, {
    steps: 10,
  })
  await page.mouse.down()
  await page.mouse.move(
    box.x + box.width / 2 - 90,
    box.y + box.height * 0.6 + 40,
    { steps: 30 }
  )
  await pause(300)
  await page.mouse.up()
  await pause(900)
}

// 4. Country
await tap(page.getByRole("combobox", { name: "IKEA country" }), 600)
await tap(page.getByRole("option", { name: /Morocco/ }), 0)
await page.waitForFunction(
  () => !document.body.textContent.includes("Checking IKEA"),
  null,
  { timeout: 40000 }
)
await pause(1600)
await scrollTo(520, 1200)
await pause(1600)
await scrollTo(0, 800)

// 5. Second room on a new floor: garden
await tap(page.getByRole("button", { name: "Add floor" }), 900)
await answer(
  "Garden",
  "Bohemian",
  "Terracotta Sun",
  "Bright daylight",
  "Al fresco dinners",
  "Splurge"
)

// 6. Whole home
await tap(page.getByRole("button", { name: "Whole home" }).first(), 1800)
await scrollTo(600, 1400)
await pause(1200)
await scrollTo(0, 800)

// 7. Share
await page.getByText("Saved", { exact: true }).waitFor({ timeout: 20000 })
await tap(page.getByRole("switch"), 1200)
const href = await page.locator("a[href^='/h/']").first().getAttribute("href")
await page.goto(`${BASE}${href}`)
await page.locator("[id^=product-]").first().waitFor()
await pause(1800)
await scrollTo(900, 1600)
await pause(1200)
await page.goto(`${BASE}${href}/opengraph-image`)
await pause(2200)

// 8. Changelog
await page.goto(`${BASE}/changelog`)
await pause(1500)
await scrollTo(500, 1400)
await pause(1200)

await context.close()
await browser.close()

const webm = readdirSync("/tmp/roomkit-demo").find((f) => f.endsWith(".webm"))
renameSync(`/tmp/roomkit-demo/${webm}`, "/tmp/roomkit-demo/demo.webm")
execSync(
  'ffmpeg -y -loglevel error -i /tmp/roomkit-demo/demo.webm -vf "scale=1440:-2,fps=30" -c:v libx264 -pix_fmt yuv420p -crf 22 -movflags +faststart docs/roomkit-demo.mp4',
  { stdio: "inherit" }
)
console.log("wrote docs/roomkit-demo.mp4")
