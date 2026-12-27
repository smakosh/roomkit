import { createServer } from "node:http"

const KEYS = {
  "Bearer e2e-key-that-works-0000": 200,
  "Bearer e2e-key-without-credits-0000": 402,
}

const EDITS = [
  [
    /checkered floor/i,
    "Checkered floor and sage walls.",
    [
      { type: "texture", surface: "floor", texture: "checker" },
      { type: "paint", surface: "wall", color: "#8c9a83" },
    ],
  ],
  [
    /undo that/i,
    "Back a step, with a herringbone floor.",
    [
      { type: "undo" },
      { type: "texture", surface: "floor", texture: "herringbone" },
    ],
  ],
  [
    /another fridge/i,
    "Here is another fridge.",
    [{ type: "replace", ref: "fridge-1", category: "fridge", query: "fridge" }],
  ],
]

function edit(request) {
  const said = String(request.messages.at(-1).content).split("Request: ").at(-1)
  const [, reply, actions] = EDITS.find(([words]) => words.test(said)) ?? [
    0,
    "Nothing to do.",
    [],
  ]
  return { transcript: said, reply, actions }
}

const refuse = (status) => ({
  error: { message: status === 401 ? "Invalid API key" : "No credits left" },
})

createServer(async (req, res) => {
  const send = (status, body) => {
    res.writeHead(status, { "content-type": "application/json" })
    res.end(JSON.stringify(body))
  }
  const access = KEYS[req.headers.authorization]
  if (req.url === "/health") return send(200, {})
  if (!access) return send(401, refuse(401))
  if (req.url === "/v1/key")
    return send(200, { data: { usage: "1.25", limit: "20" } })
  if (access !== 200) return send(access, refuse(access))
  let body = ""
  for await (const part of req) body += part
  if (req.url === "/v1/chat/completions")
    return send(200, {
      choices: [
        { message: { content: JSON.stringify(edit(JSON.parse(body))) } },
      ],
    })
  send(404, { error: { message: "Not in this stand-in" } })
}).listen(Number(process.env.PORT ?? 3211))
