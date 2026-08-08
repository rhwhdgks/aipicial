import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./backend/wrangler.jsonc" },
      miniflare: {
        bindings: {
          ENVIRONMENT_MODE: "development",
          PROTOTYPE_ACCESS_MODE: "open_local",
          PROTOTYPE_JUDGE_MODE: "mock",
          PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
          SESSION_RECEIPT_HMAC_KEY:
            "vitest-only-session-receipt-key-32-bytes-minimum",
        },
      },
    }),
  ],
  test: {
    include: ["backend/test/**/*.test.ts"],
  },
});
