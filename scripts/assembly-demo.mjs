// Records docs/assembly-demo.mp4: every piece of a composed bedroom assembled step by step.
// Usage: node scripts/assembly-demo.mjs [base-url]   (needs a running dev server and ffmpeg)
import { execSync } from "node:child_process"
import { mkdirSync, rmSync, writeFileSync } from "node:fs"
import { chromium } from "@playwright/test"

const BASE = process.argv[2] ?? "http://localhost:3000"
const DIR = "/tmp/assembly-demo"
const size = { width: 1920, height: 1080 }
rmSync(DIR, { recursive: true, force: true })
mkdirSync(`${DIR}/frames`, { recursive: true })

const browser = await chromium.launch()
const context = await browser.newContext({
  viewport: size,
  deviceScaleFactor: 1,
})
await context.addInitScript(() => {
  addEventListener("DOMContentLoaded", () => {
    const style = document.createElement("style")
    style.textContent =
      "nextjs-portal{display:none!important}#demo-cursor{position:fixed;z-index:99999;width:18px;height:18px;margin:-9px 0 0 -9px;border-radius:50%;background:rgb(30 22 16/.78);box-shadow:0 0 0 3px rgb(255 255 255/.85),0 4px 14px rgb(0 0 0/.25);pointer-events:none;opacity:0;transition:transform .12s ease,opacity .4s ease}#demo-cursor[data-live]{opacity:1}#demo-cursor[data-down]{transform:scale(.72)}"
    document.head.appendChild(style)
    const dot = document.createElement("div")
    dot.id = "demo-cursor"
    dot.style.left = "-40px"
    document.body.appendChild(dot)
    let idle = 0
    addEventListener("mousemove", (e) => {
      dot.style.left = `${e.clientX}px`
      dot.style.top = `${e.clientY}px`
      dot.setAttribute("data-live", "")
      clearTimeout(idle)
      idle = setTimeout(() => dot.removeAttribute("data-live"), 1400)
    })
    addEventListener("mousedown", () => dot.setAttribute("data-down", ""))
    addEventListener("mouseup", () => dot.removeAttribute("data-down"))
  })
})
const page = await context.newPage()
const pause = (ms) => page.waitForTimeout(ms)
let mouse = [size.width / 2, size.height / 2]
async function glide(x, y, steps = 26) {
  await page.mouse.move(x, y, { steps })
  mouse = [x, y]
}
async function tap(locator, wait = 600) {
  const box = await locator.boundingBox()
  await glide(box.x + box.width / 2, box.y + box.height / 2)
  await pause(220)
  await locator.click()
  await pause(wait)
}

await page.goto(`${BASE}/signup`)
await page.getByLabel("Name").fill("Demo")
await page.getByLabel("Email").fill(`assembly-${Date.now()}@roomkit.test`)
await page.getByLabel("Password").fill("assembly-demo-password")
await page.getByRole("button", { name: "Create account" }).click()
await page.getByRole("button", { name: "Account", exact: true }).waitFor()
await page.goto(`${BASE}/studio?new=1`)
for (const name of [
  /Bedroom/,
  /Scandinavian/,
  "Sage & Oak",
  /Golden hour/,
  /^Deep sleep$/,
  /Balanced/,
])
  await page.getByRole("radio", { name }).click()
await page.getByRole("button", { name: "Compose my room" }).click()
await page.locator("[id^=product-]").first().waitFor()
await page.mouse.move(...mouse)
await pause(2500)

const cdp = await context.newCDPSession(page)
const stamps = []
cdp.on("Page.screencastFrame", async ({ data, metadata, sessionId }) => {
  writeFileSync(
    `${DIR}/frames/${String(stamps.length).padStart(6, "0")}.jpg`,
    Buffer.from(data, "base64")
  )
  stamps.push(metadata.timestamp)
  await cdp.send("Page.screencastFrameAck", { sessionId }).catch(() => {})
})
await cdp.send("Page.startScreencast", {
  format: "jpeg",
  quality: 92,
  maxWidth: size.width,
  maxHeight: size.height,
  everyNthFrame: 1,
})

await pause(2200)
await tap(page.getByRole("button", { name: "Assembly guide" }), 400)
const guide = page.getByTestId("assembly-guide")
await guide.waitFor()
const readout = guide.locator("figure .tabular-nums")
const pieces = guide.getByRole("navigation", { name: "Pieces in this room" })
const count = await pieces.getByRole("button").count()

for (let i = 0; i < count; i++) {
  await pieces
    .getByRole("button")
    .nth(i)
    .and(page.locator("[data-active]"))
    .waitFor({ timeout: 180_000 })
  if (i === 0) {
    await readout.filter({ hasText: /^step 3\// }).waitFor({ timeout: 60_000 })
    await pause(600)
    const box = await guide.locator("figure svg").boundingBox()
    const [cx, cy] = [box.x + box.width * 0.5, box.y + box.height * 0.55]
    await glide(cx, cy, 30)
    await page.mouse.down()
    for (let k = 1; k <= 60; k++) {
      await page.mouse.move(
        cx + Math.sin((k / 60) * Math.PI) * 260,
        cy - k * 0.6
      )
      await pause(24)
    }
    await page.mouse.up()
    await glide(box.x + box.width + 120, box.y + box.height + 60, 30)
  }
  await readout.filter({ hasText: /assembled/ }).waitFor({ timeout: 180_000 })
}
await pause(6800)
await cdp.send("Page.stopScreencast")
await context.close()
await browser.close()

const list = stamps
  .map((t, i) => {
    const next = stamps[i + 1] ?? t + 1 / 30
    return `file 'frames/${String(i).padStart(6, "0")}.jpg'\nduration ${Math.max(0.001, next - t).toFixed(4)}`
  })
  .join("\n")
writeFileSync(`${DIR}/frames.txt`, `ffconcat version 1.0\n${list}\n`)
execSync(
  `ffmpeg -y -loglevel error -f concat -safe 0 -i ${DIR}/frames.txt -vf "fps=30,scale=1920:1080:flags=lanczos,format=yuv420p" -c:v libx264 -preset slow -crf 18 -movflags +faststart docs/assembly-demo.mp4`,
  { stdio: "inherit" }
)
console.log(
  `wrote docs/assembly-demo.mp4 (${stamps.length} frames, ${(stamps.at(-1) - stamps[0]).toFixed(1)}s)`
)
