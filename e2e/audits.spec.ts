import { execFile } from "node:child_process"
import { promisify } from "node:util"
import { expect, test } from "@playwright/test"

const run = promisify(execFile)

for (const [what, script, says] of [
  [
    "840 random rooms have nothing in the wrong place",
    "layout-audit",
    /840 rooms/,
  ],
  [
    "4,800 random edits keep the room, the list and the save in step",
    "edit-audit",
    /Nothing went wrong/,
  ],
  ["every build guide adds every part once", "manual-audit", /\n0 faults/],
] as const)
  test(what, async () => {
    test.slow()
    const { stdout } = await run(process.execPath, [
      "--import",
      "tsx",
      `scripts/${script}.ts`,
    ])
    expect(stdout).toMatch(says)
  })
