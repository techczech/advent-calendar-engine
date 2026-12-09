import { defineConfig } from "vitest/config";

// The tests run many builds, start local Workers and drive a headless browser.
// On a busy machine any of these can take many seconds (closing the browser has
// taken over 10), so the limits are generous. They only matter when something
// is slow or stuck.
export default defineConfig({
  test: {
    testTimeout: 120_000,
    hookTimeout: 120_000,
    expect: { poll: { timeout: 30_000 } },
  },
});
