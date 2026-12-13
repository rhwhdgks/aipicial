// A participant's review is an explicit playtest option, never a billing assertion
// or automatic face detection. Keep unknown configurations closed for Gemini.
export function geminiPhotoPolicy(env: Env): "verified" | "review" | "paused" {
  if (env.PROTOTYPE_GEMINI_BILLING_VERIFIED === "true") return "verified";
  if (env.ENVIRONMENT_MODE === "development" && env.PROTOTYPE_PHOTO_REVIEW === "non-personal") {
    return "review";
  }
  return "paused";
}

export function photoGamesPaused(env: Env): boolean {
  return env.PROTOTYPE_JUDGE_MODE === "gemini" && geminiPhotoPolicy(env) === "paused";
}
