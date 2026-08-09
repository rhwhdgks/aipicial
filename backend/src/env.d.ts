interface Env {
  /** Set with `wrangler secret put`; never commit the production value. */
  SESSION_RECEIPT_HMAC_KEY: string;
  /** Public prototype routes exist only for the exact development value. */
  ENVIRONMENT_MODE: "development" | "disabled";
  /** Development playtest switch. Production remains disabled independently. */
  PROTOTYPE_JUDGE_MODE: "mock" | "gemini";
  /** Exact model ID; aliases such as latest are intentionally rejected. */
  PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite";
  /** Server-side secret. Never expose it to the browser or commit it. */
  GEMINI_API_KEY?: string;
  /** Optional local/private-alpha admission password; store as a Worker secret. */
  PROTOTYPE_ACCESS_KEY?: string;
  /** Local may be open; a deployed playtest must use private and fail closed. */
  PROTOTYPE_ACCESS_MODE?: "open_local" | "private";
  /** Private prototype originals. Objects are never exposed through a public R2 URL. */
  PROTOTYPE_PHOTOS: R2Bucket;
}
