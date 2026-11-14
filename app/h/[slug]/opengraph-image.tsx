import { ImageResponse } from "next/og"
import { headers } from "next/headers"

import { countryOf } from "@/lib/countries"
import { composeDesign, roomName } from "@/lib/home"
import { getHomeBySlug } from "@/lib/server/homes"
import { withProducts } from "@/lib/server/hydrate"
import { sceneSvg } from "@/lib/server/scene-svg"
import { SITE_URL } from "@/lib/site"
import { getSession } from "@/lib/server/session"

export const alt = "Roomkit home"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

async function origin() {
  const h = await headers()
  const host = h.get("x-forwarded-host") ?? h.get("host")
  if (!host) return SITE_URL
  const proto =
    h.get("x-forwarded-proto") ??
    (host.startsWith("localhost") ? "http" : "https")
  return `${proto}://${host}`
}

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const session = await getSession()
  const found = await getHomeBySlug(slug, session?.user.id)
  const home = found ? withProducts(found.home) : null
  const rooms = home?.data.rooms.slice(0, 3) ?? []
  const base = await origin()
  const scenes = await Promise.all(
    rooms.map(async (room) => {
      const { composition } = composeDesign(room)
      const svg = await sceneSvg({
        origin: base,
        composition,
        palette: room.design.palette,
        lighting: room.design.lighting,
        finish: room.finish,
        width: 560,
        height: 470,
      })
      return {
        name: roomName(room, home!.data.rooms),
        src: `data:image/svg+xml;base64,${Buffer.from(svg).toString("base64")}`,
        wall: room.design.palette.wall,
      }
    })
  )
  const title = home?.title ?? "Roomkit"
  const market = home ? countryOf(home.country) : null
  const bg = scenes[0]?.wall ?? "#ece4d8"

  const image = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: `linear-gradient(135deg, ${bg} 0%, #f7f3ec 100%)`,
        fontFamily: "Georgia, serif",
        color: "#1f1b17",
        position: "relative",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 0 56px 64px",
          width: 480,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          <div
            style={{
              fontSize: 20,
              letterSpacing: 4,
              textTransform: "uppercase",
              opacity: 0.6,
              fontFamily: "monospace",
            }}
          >
            Roomkit
          </div>
          <div style={{ fontSize: 64, lineHeight: 1, letterSpacing: -1 }}>
            {title}
          </div>
        </div>
        <div
          style={{
            display: "flex",
            flexDirection: "column",
            gap: 8,
            fontSize: 22,
            opacity: 0.75,
            fontFamily: "sans-serif",
          }}
        >
          {home && (
            <div>
              {`${home.data.floors.length} ${home.data.floors.length === 1 ? "floor" : "floors"} · ${home.data.rooms.length} ${home.data.rooms.length === 1 ? "room" : "rooms"}`}
            </div>
          )}
          {market && <div>{`Real IKEA pieces · ${market.label}`}</div>}
          <div>Drawn to scale, drag and rotate</div>
        </div>
      </div>
      <div style={{ display: "flex", flex: 1, position: "relative" }}>
        {scenes.length === 0 && (
          <div style={{ margin: "auto", fontSize: 28, opacity: 0.5 }}>
            No rooms yet
          </div>
        )}
        {scenes.map((s, i) => (
          <div
            key={s.name}
            style={{
              position: "absolute",
              right: 40 + (scenes.length - 1 - i) * 140,
              top: 60 + i * 24,
              width: 520 - i * 60,
              height: 440 - i * 50,
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
            }}
          >
            <img
              src={s.src}
              width={520 - i * 60}
              height={400 - i * 50}
              alt={s.name}
            />
            <div
              style={{
                fontSize: 18,
                fontFamily: "monospace",
                letterSpacing: 2,
                textTransform: "uppercase",
                opacity: 0.6,
              }}
            >
              {s.name}
            </div>
          </div>
        ))}
      </div>
    </div>,
    { ...size }
  )

  try {
    return new Response(await image.arrayBuffer(), {
      headers: { "content-type": contentType },
    })
  } catch {
    // Satori and resvg need WebAssembly compiled at runtime, which some Workers
    // hosts forbid. Fall back to a plain SVG card so the link preview still resolves.
    return new Response(fallbackSvg(title, scenes[0]), {
      headers: { "content-type": "image/svg+xml" },
    })
  }
}

function fallbackSvg(title: string, scene?: { src: string; wall: string }) {
  const escaped = title.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)
  const bg = scene?.wall ?? "#ece4d8"
  const picture = scene
    ? `<image href="${scene.src}" x="620" y="80" width="520" height="470" />`
    : ""
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="#f7f3ec"/></linearGradient></defs>
  <rect width="100%" height="100%" fill="url(#g)"/>
  <text x="64" y="96" font-family="monospace" font-size="20" letter-spacing="4" fill="#1f1b17" opacity="0.6">ROOMKIT</text>
  <text x="64" y="180" font-family="Georgia, serif" font-size="64" fill="#1f1b17">${escaped}</text>
  <text x="64" y="560" font-family="sans-serif" font-size="22" fill="#1f1b17" opacity="0.75">Drawn to scale, drag and rotate</text>
  ${picture}
</svg>`
}
