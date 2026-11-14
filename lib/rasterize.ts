export async function rasterizeScene(
  svg: SVGSVGElement,
  width = 1536,
  height = 1024,
  background = "#f4efe6"
) {
  const sprite = document.getElementById("room-sprite")
  if (!sprite) throw new Error("Sprite sheet not loaded")
  const clone = svg.cloneNode(true) as SVGSVGElement
  clone.querySelectorAll(".room-markers").forEach((n) => n.remove())
  const ids = new Set<string>()
  clone.querySelectorAll("use").forEach((u) => {
    const href = u.getAttribute("href")
    if (href?.startsWith("#")) ids.add(href.slice(1))
  })
  const defs = document.createElementNS("http://www.w3.org/2000/svg", "defs")
  const spriteDefs = sprite.querySelector("defs")
  if (spriteDefs) defs.innerHTML = spriteDefs.innerHTML
  ids.forEach((id) => {
    const symbol =
      sprite.querySelector(`#${CSS.escape(id)}`) ??
      document
        .getElementById("product-sprites")
        ?.querySelector(`#${CSS.escape(id)}`)
    if (symbol) defs.appendChild(symbol.cloneNode(true))
  })
  const style = defs.querySelector("style")
  if (style)
    style.textContent = (style.textContent ?? "").replace(/#room-sprite /g, "")
  clone.insertBefore(defs, clone.firstChild)
  clone.setAttribute("xmlns", "http://www.w3.org/2000/svg")
  clone.setAttribute("xmlns:xlink", "http://www.w3.org/1999/xlink")
  clone.setAttribute("width", String(width))
  clone.setAttribute("height", String(height))
  clone.setAttribute("class", "")
  const markup = new XMLSerializer().serializeToString(clone)
  const url = URL.createObjectURL(new Blob([markup], { type: "image/svg+xml" }))
  try {
    const img = new Image()
    img.decoding = "async"
    img.src = url
    await img.decode()
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext("2d")!
    ctx.fillStyle = background
    ctx.fillRect(0, 0, width, height)
    ctx.drawImage(img, 0, 0, width, height)
    return canvas.toDataURL("image/png")
  } finally {
    URL.revokeObjectURL(url)
  }
}
