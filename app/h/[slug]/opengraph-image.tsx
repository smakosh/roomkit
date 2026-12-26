import { ImageResponse } from "next/og"

import { composeDesign } from "@/lib/home"
import { bestQuarter, sceneSvg } from "@/lib/scene"
import { getHomeBySlug } from "@/lib/server/homes"
import { withProducts } from "@/lib/server/hydrate"
import { getSession } from "@/lib/server/session"

export const alt = "Roomkit home"
export const size = { width: 1200, height: 630 }
export const contentType = "image/png"

export default async function OpenGraphImage({
  params,
}: {
  params: Promise<{ slug: string }>
}) {
  const { slug } = await params
  const session = await getSession()
  const found = await getHomeBySlug(slug, session?.user.id)
  const home = found ? withProducts(found.home) : null
  const rooms = home?.data.rooms ?? []
  const [first] = rooms
  const composition = first && composeDesign(first).composition
  const scene = composition
    ? sceneSvg(composition, {
        palette: first.design.palette,
        lighting: first.design.lighting,
        quarter: bestQuarter(composition),
        ...(first.finish ? { finish: first.finish } : {}),
        photos: false,
        px: 180,
      })
    : null
  const src = scene
    ? `data:image/svg+xml;base64,${Buffer.from(scene.svg).toString("base64")}`
    : null
  const title = home?.title ?? "Roomkit"
  const line = `${rooms.length} ${rooms.length === 1 ? "room" : "rooms"} of real IKEA furniture. Walk through it in 3D.`

  const image = new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: "#ffffff",
        color: "#111111",
        border: "14px solid #111111",
      }}
    >
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          width: 520,
          padding: "44px 0 44px 48px",
        }}
      >
        <div style={{ display: "flex", fontSize: 34, fontWeight: 800 }}>
          roomkit
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div
            style={{
              fontSize: title.length > 18 ? 62 : 82,
              fontWeight: 800,
              lineHeight: 0.96,
              letterSpacing: -3,
            }}
          >
            {title}
          </div>
          <div style={{ fontSize: 26, lineHeight: 1.25, color: "#595955" }}>
            {line}
          </div>
        </div>
      </div>
      <div
        style={{
          display: "flex",
          flex: 1,
          alignItems: "center",
          justifyContent: "center",
          background: "#f3f3f0",
        }}
      >
        {src && scene && (
          <img
            src={src}
            alt=""
            width={600}
            height={Math.round((600 * scene.height) / scene.width)}
          />
        )}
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
    // hosts forbid. A plain SVG card still gives the link a preview.
    return new Response(fallback(title, line, src), {
      headers: { "content-type": "image/svg+xml" },
    })
  }
}

function fallback(title: string, line: string, src: string | null) {
  const safe = (s: string) =>
    s.replace(/[<>&"]/g, (c) => `&#${c.charCodeAt(0)};`)
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size.width}" height="${size.height}" viewBox="0 0 ${size.width} ${size.height}">
  <rect width="100%" height="100%" fill="#fff"/>
  <rect x="600" width="600" height="630" fill="#f3f3f0"/>
  <rect x="7" y="7" width="1186" height="616" fill="none" stroke="#111" stroke-width="14"/>
  <text x="62" y="104" font-family="sans-serif" font-weight="800" font-size="34" fill="#111">roomkit</text>
  <text x="62" y="500" font-family="sans-serif" font-weight="800" font-size="62" fill="#111">${safe(title)}</text>
  <text x="62" y="552" font-family="sans-serif" font-size="22" fill="#595955">${safe(line)}</text>
  ${src ? `<image href="${src}" x="620" y="90" width="550" height="450"/>` : ""}
</svg>`
}
