import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./static-site/tests",
  use: {
    baseURL: "http://127.0.0.1:4179/icer/",
    ...devices["Desktop Chrome"],
  },
  webServer: {
    command: "npx vite preview --config vite.pages.config.js --base=/icer/ --host=127.0.0.1 --port=4179 --strictPort",
    url: "http://127.0.0.1:4179/icer/",
    reuseExistingServer: false,
  },
});
