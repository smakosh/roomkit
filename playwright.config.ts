import { defineConfig, devices } from "@playwright/test"

const PORT = Number(process.env.PORT ?? 3210)
const GATEWAY = PORT + 1
const SLOW = process.env.CI ? 3 : 1
const GPU =
  process.platform === "darwin"
    ? ["--use-angle=metal", "--enable-gpu"]
    : ["--use-angle=swiftshader", "--enable-unsafe-swiftshader"]

const untilWeStop = (command: string) =>
  `(${command}; kill -9 0) & cat; kill -9 0`

export default defineConfig({
  testDir: "./e2e",
  timeout: 90_000 * SLOW,
  expect: { timeout: 15_000 * SLOW },
  fullyParallel: true,
  workers: process.env.CI ? 2 : 4,
  retries: 0,
  reporter: [["list"], ["html", { open: "never", outputFolder: "e2e/report" }]],
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    ...devices["Desktop Chrome"],
    launchOptions: { args: GPU },
  },
  webServer: [
    {
      command: untilWeStop("node e2e/gateway.mjs"),
      url: `http://localhost:${GATEWAY}/health`,
      reuseExistingServer: true,
      env: { PORT: String(GATEWAY) },
    },
    {
      command: untilWeStop(`npx ploy dev -p ${PORT}`),
      url: `http://localhost:${PORT}`,
      reuseExistingServer: true,
      timeout: 180_000,
      env: {
        BETTER_AUTH_SECRET:
          process.env.BETTER_AUTH_SECRET ??
          "e2e-secret-0123456789abcdef0123456789",
        BETTER_AUTH_URL: `http://localhost:${PORT}`,
        NEXT_PUBLIC_APP_URL: `http://localhost:${PORT}`,
        LLM_GATEWAY_BASE_URL: `http://localhost:${GATEWAY}/v1`,
      },
    },
  ],
})
