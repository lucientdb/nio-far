import { defineConfig, devices } from "@playwright/test";

/**
 * Tests end-to-end du parcours Nio-Far.
 * Utilise le navigateur Chrome du système (channel "chrome") pour éviter
 * tout téléchargement de binaire. En CI, Playwright installe Chromium.
 * Le backend (uvicorn) et le frontend (next start) doivent déjà tourner :
 * - E2E_BASE_URL (défaut http://127.0.0.1:3100) = frontend
 * Lancement local : voir e2e/README.md
 */
const BASE = process.env.E2E_BASE_URL || "http://127.0.0.1:3100";
const useSystemChrome = process.env.PW_SYSTEM_CHROME === "1";

export default defineConfig({
  testDir: "./e2e",
  timeout: 30000,
  expect: { timeout: 10000 },
  retries: process.env.CI ? 1 : 0,
  reporter: [["list"]],
  use: {
    baseURL: BASE,
    trace: "on-first-retry",
    ...(useSystemChrome ? { channel: "chrome" } : {}),
  },
  projects: [
    { name: "chromium", use: { ...devices["Desktop Chrome"], ...(useSystemChrome ? { channel: "chrome" } : {}) } },
  ],
});
