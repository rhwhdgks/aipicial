import { cloudflareTest } from "@cloudflare/vitest-pool-workers";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    cloudflareTest({
      wrangler: { configPath: "./backend/wrangler.jsonc" },
      miniflare: {
        bindings: {
          ENVIRONMENT_MODE: "development",
          PROTOTYPE_JUDGE_MODE: "mock",
          PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite",
          PROTOTYPE_ADMISSION_MODE: "open",
          PROTOTYPE_ADMISSION_UNTIL_MS: "4102444800000",
          PROTOTYPE_AI_ENABLED: "true",
          PROTOTYPE_GEMINI_BILLING_VERIFIED: "true", // simulated provider only
          PROTOTYPE_MAX_AI_CALLS_PER_DAY: "10000",
          PROTOTYPE_LIMIT_PROFILE: "test",
          SESSION_RECEIPT_HMAC_KEY:
            "vitest-only-session-receipt-key-32-bytes-minimum",
        },
      },
    }),
  ],
  test: {
    include: ["backend/test/**/*.test.ts"],
    // Room flows run many requests; 15s keeps a busy machine from turning slow runs into false failures.
    testTimeout: 15_000,
  },
});
