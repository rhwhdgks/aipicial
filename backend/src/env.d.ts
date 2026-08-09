interface Env {
  /** Set with `wrangler secret put`; never commit the production value. */
  SESSION_RECEIPT_HMAC_KEY: string;
  /** Public prototype routes exist only for the exact development value. */
  ENVIRONMENT_MODE: "development" | "disabled";
  /** Development playtest switch. Production remains disabled independently. */
  PROTOTYPE_JUDGE_MODE: "mock" | "gemini";
  /** Exact model ID; aliases such as latest are intentionally rejected. */
  PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite";
  /** Playtest-only Durable Object residency. Omitted in local tests. */
  PROTOTYPE_ROOM_JURISDICTION?: "us";
  /** Server-side secret. Never expose it to the browser or commit it. */
  GEMINI_API_KEY?: string;
  /** Private prototype originals. Objects are never exposed through a public R2 URL. */
  PROTOTYPE_PHOTOS: R2Bucket;
}
