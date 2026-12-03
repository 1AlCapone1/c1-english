import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 1,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: process.env.E2E_BASE_URL || "http://localhost:4173", trace: "retain-on-failure" },
  webServer: process.env.E2E_BASE_URL ? undefined : { command: "npx vite preview --outDir dist-e2e --port 4173 --strictPort", port: 4173, reuseExistingServer: true },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"] }, testIgnore: /screens\.spec\.ts/ },
    { name: "mobile", use: { ...devices["Pixel 7"] }, testMatch: /(responsive|daily)\.spec\.ts/ },
    // design review screenshots (manual workflow "screens")
    { name: "iphone", use: { ...devices["iPhone 13"], browserName: "chromium" }, testMatch: /screens\.spec\.ts/ },
    { name: "iphone-dark", use: { ...devices["iPhone 13"], browserName: "chromium", colorScheme: "dark" }, testMatch: /screens\.spec\.ts/ },
  ],
});
