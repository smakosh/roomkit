import { devices, expect, test, type Page } from "@playwright/test"

import {
  cards,
  furnishWith,
  JATTEBO,
  pieces,
  PLANT,
  saved,
  TABLE,
  tourOf,
  TV_UNIT,
  view,
} from "./studio"

const { viewport, userAgent, deviceScaleFactor, isMobile, hasTouch } =
  devices["Pixel 7"]
test.use({ viewport, userAgent, deviceScaleFactor, isMobile, hasTouch })

declare global {
  interface Window {
    eye?: number[]
  }
}

test.beforeEach(({ page }) =>
  page.addInitScript(() => {
    const gl = WebGL2RenderingContext.prototype
    const names = new WeakMap<WebGLUniformLocation, string>()
    const { getUniformLocation, uniformMatrix4fv } = gl
    gl.getUniformLocation = function (program, name) {
      const at = getUniformLocation.call(this, program, name)
      if (at) names.set(at, name)
      return at
    }
    gl.uniformMatrix4fv = function (
      at: WebGLUniformLocation | null,
      flip: boolean,
      data: Float32List,
      ...more: number[]
    ) {
      if (at && names.get(at) === "viewMatrix") window.eye = Array.from(data)
      return Reflect.apply(uniformMatrix4fv, this, [at, flip, data, ...more])
    }
  })
)

async function eye(page: Page) {
  await page.waitForTimeout(120)
  const m = await page.evaluate(() => window.eye!)
  const at = (k: number) =>
    -(m[k] * m[12] + m[k + 1] * m[13] + m[k + 2] * m[14])
  return {
    yaw: Math.atan2(m[2], m[10]),
    pitch: Math.asin(-m[6]),
    x: at(0),
    y: at(4),
    z: at(8),
  }
}

async function fingers(page: Page) {
  const cdp = await page.context().newCDPSession(page)
  const down = new Map<number, { id: number; x: number; y: number }>()
  const send = (
    type: "touchStart" | "touchMove" | "touchEnd",
    touchPoints = [...down.values()]
  ) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints })
  const press = (id: number, [x, y]: number[]) => {
    down.set(id, { id, x, y })
    return send("touchStart")
  }
  const slide = async (id: number, dx: number, dy: number, steps = 8) => {
    const p = down.get(id)!
    for (let i = 0; i < steps; i++) {
      p.x += dx / steps
      p.y += dy / steps
      await send("touchMove")
    }
  }
  const lift = (id: number) => {
    const p = down.get(id)!
    down.delete(id)
    return send("touchEnd", [p])
  }
  return { press, slide, lift }
}

async function walkTheFlat(page: Page) {
  await page.goto("/")
  const tour = await tourOf(page)
  await view(page, "Walk")
  await expect(page.getByLabel("Walking through: Living room")).toBeVisible({
    timeout: 30_000,
  })
  const canvas = tour.locator("canvas")
  await canvas.scrollIntoViewIfNeeded()
  await expect
    .poll(async () => {
      const [a, b] = [await eye(page), await eye(page)]
      return a.y < 1.7 && a.x === b.x && a.yaw === b.yaw
    })
    .toBe(true)
  const box = (await canvas.boundingBox())!
  const base = (await page
    .getByRole("application", { name: "Walk" })
    .boundingBox())!
  return {
    tour,
    clear: [box.x + box.width * 0.8, box.y + box.height * 0.45],
    stick: [base.x + base.width / 2, base.y + base.height / 2],
  }
}

test("a floor can be deleted without a mouse", async ({ page }) => {
  await furnishWith(page, [JATTEBO, PLANT])
  await page.getByRole("button", { name: "Add a floor" }).tap()
  await expect(cards(page)).toHaveCount(0)
  const remove = page.getByRole("button", { name: "Delete First floor" })
  await remove.tap()
  await expect(remove).toBeHidden()
  await expect(cards(page)).toHaveCount(2)
})

test("one thumb walks while the other looks around", async ({ page }) => {
  const { clear, stick } = await walkTheFlat(page)
  const { press, slide, lift } = await fingers(page)
  const start = await eye(page)

  await press(1, clear)
  await press(2, stick)
  await slide(2, 0, -40)
  await page.waitForTimeout(500)
  const walked = await eye(page)
  expect(walked.yaw).toBeCloseTo(start.yaw, 3)
  expect(walked.pitch).toBeCloseTo(start.pitch, 3)
  expect(Math.hypot(walked.x - start.x, walked.z - start.z)).toBeGreaterThan(
    0.2
  )

  await slide(1, -100, 0)
  const turned = await eye(page)
  expect(turned.yaw).toBeCloseTo(start.yaw - 0.42, 2)

  await lift(2)
  await page.waitForTimeout(600)
  const stopped = await eye(page)
  await slide(1, 50, -50)
  const looked = await eye(page)
  expect(looked.yaw).toBeCloseTo(stopped.yaw + 0.21, 2)
  expect(looked.pitch).toBeCloseTo(stopped.pitch - 0.21, 2)
  expect(looked.x).toBeCloseTo(stopped.x, 2)

  await press(3, stick)
  await lift(1)
  await slide(3, 0, 40)
  await page.waitForTimeout(400)
  const back = await eye(page)
  expect(back.yaw).toBeCloseTo(looked.yaw, 3)
  expect(Math.hypot(back.x - looked.x, back.z - looked.z)).toBeGreaterThan(0.1)
  await lift(3)
})

test("a quick swipe only looks, a tap opens or switches", async ({ page }) => {
  const { tour, clear } = await walkTheFlat(page)
  const { press, slide, lift } = await fingers(page)
  const verb = tour.getByText(/(Open|Close|Turn on|Turn off)$/)
  await press(1, clear)
  for (let i = 0; i < 25 && !(await verb.isVisible()); i++) {
    await slide(1, -10, 0, 1)
    await page.waitForTimeout(260)
  }
  await lift(1)
  const before = await verb.innerText()
  for (const way of [1, -1]) {
    await press(1, clear)
    await slide(1, 20 * way, 0, 2)
    await slide(1, -20 * way, 0, 2)
    await lift(1)
    await page.waitForTimeout(400)
    await expect(verb).toHaveText(before, { useInnerText: true })
  }
  await press(1, clear)
  await lift(1)
  await expect(verb).not.toHaveText(before, { useInnerText: true })
})

test("the page scrolls over the 3D rooms", async ({ page }) => {
  await page.goto("/")
  const canvas = (await tourOf(page)).locator("canvas")
  await canvas.scrollIntoViewIfNeeded()
  const { press, slide, lift } = await fingers(page)
  const top = () => page.evaluate(() => window.scrollY)
  const from = await top()
  const box = (await canvas.boundingBox())!
  await press(1, [box.x + box.width / 2, box.y + box.height * 0.7])
  await slide(1, 0, -200, 12)
  await lift(1)
  await expect.poll(top).toBeGreaterThan(from + 120)
  const { yaw } = await eye(page)
  await press(1, [box.x + box.width / 2, 400])
  await slide(1, 90, 0, 12)
  await lift(1)
  expect(Math.abs((await eye(page)).yaw - yaw)).toBeGreaterThan(0.2)
})

test("a piece follows one finger, a second one never moves it", async ({
  page,
}) => {
  await furnishWith(page, [JATTEBO, TV_UNIT, TABLE, PLANT])
  await saved(page)
  const { press, slide, lift } = await fingers(page)
  const table = pieces(page).and(
    page.getByRole("button", { name: /coffee table/i })
  )
  const spot = async () => {
    await page.waitForTimeout(200)
    return table.locator("use").first().getAttribute("transform")
  }
  const middle = async () => {
    const b = (await table.boundingBox())!
    return [b.x + b.width / 2, b.y + b.height / 2]
  }
  const undo = page.getByRole("button", { name: "Undo", exact: true })

  const home = await spot()
  await press(1, await middle())
  await slide(1, -28, 14)
  const half = await spot()
  await slide(1, -28, 14)
  const moved = await spot()
  expect(new Set([home, half, moved]).size).toBe(3)
  const [x, y] = await middle()
  await press(2, [x + 50, y - 50])
  await slide(2, 30, -30)
  expect(await spot()).toBe(moved)
  await lift(2)
  await lift(1)
  await expect(undo).toBeEnabled()
  await undo.click()
  await expect.poll(spot).toBe(home)
  const plan = () =>
    pieces(page)
      .locator("use")
      .evaluateAll((all) => all.map((u) => u.getAttribute("transform")).join())
  const before = await plan()

  await view(page, "3D")
  const canvas = page.locator("canvas[data-ready=true]")
  await expect(canvas).toBeVisible({ timeout: 30_000 })
  await page.waitForTimeout(1500)
  const box = (await canvas.boundingBox())!
  const turn = cards(page).getByRole("button", { name: "Turn", exact: true })
  let at = [0, 0]
  for (const [i, j] of [
    [0.5, 0.5],
    [0.6, 0.45],
    [0.6, 0.6],
    [0.7, 0.55],
    [0.4, 0.55],
    [0.3, 0.5],
  ]) {
    at = [box.x + box.width * i, box.y + box.height * j]
    await press(1, at)
    await lift(1)
    await page.waitForTimeout(200)
    if (await turn.isVisible()) break
  }
  await expect(turn).toBeVisible()
  const far = await eye(page)
  await press(1, at)
  await press(2, [at[0], at[1] + 50])
  await slide(2, 0, 70)
  const near = await eye(page)
  expect(near.y).toBeLessThan(far.y - 0.2)
  await lift(2)
  await lift(1)
  await view(page, "Drawing")
  await expect(table).toBeVisible()
  expect(await plan()).toBe(before)
})

test("a change that was not saved says so and can be saved again", async ({
  page,
}) => {
  await furnishWith(page, [JATTEBO, TABLE])
  await saved(page)
  const title = page.getByLabel("Home name")
  const again = page.getByRole("button", { name: "Not saved. Try again" })
  await page.route("**/studio?home=*", (route) =>
    route.request().method() === "POST" ? route.abort() : route.continue()
  )
  await title.fill("On a train")
  await expect(again).toBeVisible({ timeout: 20_000 })
  await page.unroute("**/studio?home=*")
  await again.click()
  await expect(again).toBeHidden()
  await saved(page)
  await page.reload()
  await expect(title).toHaveValue("On a train")
})
