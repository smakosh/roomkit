const ALLOWED =
  /^https:\/\/www\.ikea\.com\/[a-z]{2}\/[a-z]{2}\/images\/products\/[\w-]+\.jpg$/

export async function GET(req: Request) {
  const url = new URL(req.url).searchParams.get("u") ?? ""
  if (!ALLOWED.test(url)) return new Response("Not found", { status: 404 })
  const res = await fetch(url, { signal: AbortSignal.timeout(12_000) }).catch(
    () => null
  )
  if (!res?.ok) return new Response("Not found", { status: 404 })
  return new Response(res.body, {
    headers: {
      "content-type": res.headers.get("content-type") ?? "image/jpeg",
      "cache-control": "public, max-age=604800, immutable",
    },
  })
}
