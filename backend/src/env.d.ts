interface Env {
  /** Set with `wrangler secret put`; never commit the production value. */
  SESSION_RECEIPT_HMAC_KEY: string;
  /** Public prototype routes exist only for the exact development value. */
  ENVIRONMENT_MODE: "development" | "disabled";
  /** Development playtest switch. Production remains disabled independently. */
  PROTOTYPE_JUDGE_MODE: "mock" | "gemini";
  /** Exact model ID; aliases such as latest are intentionally rejected. */
  PROTOTYPE_GEMINI_MODEL: "gemini-3.5-flash-lite";
  /** New room admission is fail-closed unless explicitly opened. */
  PROTOTYPE_ADMISSION_MODE?: "open" | "closed";
  /** Absolute server timestamp. All prototype API traffic is closed at/after it. */
  PROTOTYPE_ADMISSION_UNTIL_MS?: string;
  /** Remote provider kill switch. Mock mode remains available for local tests. */
  PROTOTYPE_AI_ENABLED?: "true" | "false";
  /** Operator verified the project behind the deployed API key has active billing. */
  PROTOTYPE_GEMINI_BILLING_VERIFIED?: "true" | "false";
  /** Only accept photos participants reviewed for faces and personal data. */
  PROTOTYPE_PHOTO_REVIEW?: "non-personal";
  /** Exact daily Gemini request ceiling for the playtest. */
  PROTOTYPE_MAX_AI_CALLS_PER_DAY?: string;
  /** Test-only generous request quotas; deployed configs must use strict. */
  PROTOTYPE_LIMIT_PROFILE?: "strict" | "test";
  /** Playtest-only Durable Object residency. Omitted in local tests. */
  PROTOTYPE_ROOM_JURISDICTION?: "us";
  /** Server-side secret. Never expose it to the browser or commit it. */
  GEMINI_API_KEY?: string;
  /** Private prototype originals. Objects are never exposed through a public R2 URL. */
  PROTOTYPE_PHOTOS: R2Bucket;
  /** Anonymous playtest timings and connection-health counters. */
  PLAYTEST_METRICS?: AnalyticsEngineDataset;
  /** Report alerts. Set with `wrangler secret put`; reports are still stored without them. */
  TELEGRAM_BOT_TOKEN?: string;
  /** The operator's private chat with the bot; only it may press the alert buttons. */
  TELEGRAM_CHAT_ID?: string;
  /** Sent by Telegram with every webhook call so the worker knows the call is genuine. */
  TELEGRAM_WEBHOOK_SECRET?: string;
  /** Contact address shown in the terms and the privacy policy. */
  SUPPORT_EMAIL?: string;
  /** Name shown as the privacy officer on /privacy; kept out of the repository. */
  PRIVACY_OFFICER_NAME?: string;
}
