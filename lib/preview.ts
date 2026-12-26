import type { Composition } from "./layout"
import { sceneSvg, type Quarter } from "./scene"
import type { Finish, Lighting, Palette } from "./types"

export const PREVIEW = { width: 1200, height: 630 }

export const previewLine = (rooms: number) =>
  `${rooms} ${rooms === 1 ? "room" : "rooms"} of real IKEA furniture. Walk through it in 3D.`

export async function drawPreview(o: {
  title: string
  rooms: number
  room: {
    composition: Composition
    quarter: Quarter
    palette: Palette
    lighting: Lighting
    finish?: Finish
  }
}) {
  const { width: W, height: H } = PREVIEW
  const canvas = document.createElement("canvas")
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext("2d")!
  const family = getComputedStyle(document.body).fontFamily
  const text = (s: string, x: number, y: number, size: number, bold = true) => {
    g.font = `${bold ? 800 : 400} ${size}px ${family}`
    g.letterSpacing = `${bold ? -size * 0.045 : 0}px`
    g.fillText(s, x, y)
  }
  const wrap = (s: string, wide: number) => {
    const lines: string[] = []
    for (const word of s.split(" ")) {
      const last = lines.at(-1)
      if (last !== undefined && g.measureText(`${last} ${word}`).width <= wide)
        lines[lines.length - 1] = `${last} ${word}`
      else lines.push(word)
    }
    return lines
  }
  g.fillStyle = "#ffffff"
  g.fillRect(0, 0, W, H)
  g.fillStyle = "#f3f3f0"
  g.fillRect(560, 0, W - 560, H)

  const { composition, ...look } = o.room
  const scene = sceneSvg(composition, { ...look, photos: false })
  const url = URL.createObjectURL(
    new Blob([scene.svg], { type: "image/svg+xml" })
  )
  try {
    const picture = new Image()
    picture.src = url
    await picture.decode()
    const k = Math.min(600 / scene.width, 540 / scene.height)
    const [w, h] = [scene.width * k, scene.height * k]
    g.drawImage(picture, 873 - w / 2, (H - h) / 2, w, h)
  } finally {
    URL.revokeObjectURL(url)
  }

  g.fillStyle = "#111111"
  text("roomkit", 60, 96, 40)
  const size = o.title.length > 18 ? 62 : 82
  text("", 0, 0, size)
  const title = wrap(o.title, 470).slice(0, 3)
  const top = 500 - (title.length - 1) * size
  title.forEach((s, i) => text(s, 60, top + i * size, size))
  g.fillStyle = "#595955"
  text("", 0, 0, 26, false)
  wrap(previewLine(o.rooms), 460).forEach((s, i) =>
    text(s, 60, 548 + i * 32, 26, false)
  )
  g.strokeStyle = "#111111"
  g.lineWidth = 14
  g.strokeRect(7, 7, W - 14, H - 14)
  return canvas.toDataURL("image/jpeg", 0.88)
}
