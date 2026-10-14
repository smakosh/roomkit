import type { Product } from "./types"

const loaded = new Map<string, Promise<void>>()

function host() {
  const existing = document.getElementById("product-sprites")
  if (existing) return existing
  const el = document.createElement("div")
  el.id = "product-sprites"
  el.setAttribute("aria-hidden", "true")
  el.style.cssText =
    "position:absolute;width:0;height:0;overflow:hidden;pointer-events:none"
  document.body.appendChild(el)
  return el
}

export async function loadProductSprites(products: Product[]) {
  await Promise.all(
    products
      .filter((p) => p.sprites)
      .map((p) => {
        let job = loaded.get(p.sprite)
        if (!job) {
          job = fetch(`/ikea/${p.sprite}.svg`)
            .then((r) => {
              if (!r.ok)
                throw new Error(`Sprite for ${p.name} failed (${r.status})`)
              return r.text()
            })
            .then((text) => {
              const wrap = document.createElement("div")
              wrap.innerHTML = text
              const svg = wrap.querySelector("svg")
              if (!svg) throw new Error(`Sprite for ${p.name} is not an SVG`)
              svg.setAttribute("width", "0")
              svg.setAttribute("height", "0")
              host().appendChild(svg)
            })
          job.catch(() => loaded.delete(p.sprite))
          loaded.set(p.sprite, job)
        }
        return job
      })
  )
}
