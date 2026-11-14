// Records docs/voice-demo.mp4 against a running dev server (macOS: uses `say` for the spoken requests).
// Usage: node scripts/voice-demo.mjs [base-url]
import { execFileSync } from "node:child_process"
import { mkdirSync, readFileSync, readdirSync, rmSync } from "node:fs"
import { chromium } from "@playwright/test"

const BASE = process.argv[2] ?? "http://localhost:3000"
const DIR = "/tmp/roomkit-voice"
const LINES = [
  "Paint the walls sage green and make the floor herringbone",
  "Move the sofa to the opposite wall",
  "Add a tall plant in the back corner",
  "Turn the sofa terracotta",
  "Add a yellow armchair next to the coffee table",
  "Put brick on the walls and switch to evening lighting",
  "Undo that",
]

rmSync(DIR, { recursive: true, force: true })
mkdirSync(DIR, { recursive: true })
LINES.forEach((line, i) =>
  execFileSync("say", [
    "-v",
    "Samantha",
    "-o",
    `${DIR}/clip-${i}.wav`,
    "--data-format=LEI16@22050",
    line,
  ])
)

const size = { width: 1440, height: 900 }
const browser = await chromium.launch({
  args: ["--autoplay-policy=no-user-gesture-required"],
})

const setup = await browser.newContext({ viewport: size })
const first = await setup.newPage()
await first.goto(`${BASE}/signup`)
await first.getByLabel("Name").fill("Voice demo")
await first
  .getByLabel("Email")
  .fill(`voice-${Date.now().toString(36)}@roomkit.test`)
await first.getByLabel("Password").fill("correct-horse-battery-staple")
await first.getByRole("button", { name: "Create account" }).click()
await first.getByRole("button", { name: "Account", exact: true }).waitFor()
const storageState = await setup.storageState()
await setup.close()

const context = await browser.newContext({
  viewport: size,
  deviceScaleFactor: 1,
  storageState,
  recordVideo: { dir: DIR, size },
})
const started = Date.now()
await context.addInitScript(() => {
  window.__clip = ""
  SpeechSynthesis.prototype.speak = () => {}
  Element.prototype.requestFullscreen = async () => {}
  navigator.mediaDevices.getUserMedia = async () => {
    const ctx = new AudioContext()
    const data = await (await fetch(window.__clip)).arrayBuffer()
    const source = ctx.createBufferSource()
    source.buffer = await ctx.decodeAudioData(data)
    const out = ctx.createMediaStreamDestination()
    source.connect(out)
    source.start(ctx.currentTime + 0.25)
    return out.stream
  }
})
await context.route("**/__clips/*", (route) =>
  route.fulfill({
    contentType: "audio/wav",
    body: readFileSync(`${DIR}/${route.request().url().split("/").pop()}`),
  })
)
const page = await context.newPage()
const pause = (ms) => page.waitForTimeout(ms)
const shot = (name) => page.screenshot({ path: `${DIR}/${name}.png` })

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

await page.goto(`${BASE}/studio?new=1`)
for (const name of [
  /Living room/,
  /Scandinavian/,
  "Oat & Walnut",
  /Bright daylight/,
  "Movie nights",
  /Balanced/,
])
  await tap(page.getByRole("radio", { name }), 350)
await tap(page.getByRole("button", { name: "Compose my room" }), 0)
await page.locator("[id^=product-]").first().waitFor()
await pause(2200)

await tap(page.getByRole("button", { name: "Open full screen" }), 1600)
const dialog = page.getByRole("dialog")
const mic = dialog.getByRole("button", { name: "Talk to the room" })
const turns = dialog.locator('ol[aria-label="What changed"] > li')
const marks = []
await shot("0-open")

for (const [i, line] of LINES.entries()) {
  await page.evaluate((url) => (window.__clip = url), `/__clips/clip-${i}.wav`)
  await glide(mic)
  await pause(300)
  await mic.click()
  marks.push(Date.now() - started + 250)
  await turns.nth(i).waitFor({ timeout: 60000 })
  const text = (await turns.nth(i).innerText()).replace(/\n+/g, " | ")
  console.log(`${i + 1}. ${line}\n   -> ${text}`)
  if (
    (await turns.nth(i).locator(".text-destructive").count()) ||
    !(await turns.nth(i).locator("ul > li").count())
  )
    throw new Error(`Take spoiled at "${line}", run it again`)
  await pause(2400)
  await shot(`${i + 1}-turn`)
}

await tap(dialog.getByRole("button", { name: "Done" }), 1500)
await page.getByText("Saved", { exact: true }).waitFor({ timeout: 20000 })
await shot("8-closed")
await page.mouse.wheel(0, 500)
await pause(1800)
await page.reload()
await page.locator("svg.room-scene").first().waitFor()
await pause(1200)
await tap(page.locator("button:has(svg.room-scene)").first(), 2200)
await shot("9-reloaded")

await context.close()
await browser.close()

const webm = readdirSync(DIR).find((f) => f.endsWith(".webm"))
const inputs = LINES.flatMap((_, i) => ["-i", `${DIR}/clip-${i}.wav`])
const delays = marks
  .map((ms, i) => `[${i + 1}:a]adelay=${ms}:all=1[a${i}]`)
  .join(";")
const mix = `${marks.map((_, i) => `[a${i}]`).join("")}amix=inputs=${marks.length}:normalize=0[a]`
execFileSync(
  "ffmpeg",
  [
    "-y",
    "-loglevel",
    "error",
    "-i",
    `${DIR}/${webm}`,
    ...inputs,
    "-filter_complex",
    `[0:v]scale=1440:-2,fps=30[v];${delays};${mix}`,
    "-map",
    "[v]",
    "-map",
    "[a]",
    "-c:v",
    "libx264",
    "-pix_fmt",
    "yuv420p",
    "-crf",
    "22",
    "-c:a",
    "aac",
    "-movflags",
    "+faststart",
    "docs/voice-demo.mp4",
  ],
  { stdio: "inherit" }
)
console.log("wrote docs/voice-demo.mp4")
