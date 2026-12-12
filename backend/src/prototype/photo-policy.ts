// This is an operator confirmation about the project behind the API key.
// Nothing in an uploaded image is sent to a provider to decide whether it contains a face.
export function photoGamesPaused(env: Env): boolean {
  return env.PROTOTYPE_JUDGE_MODE === "gemini" && env.PROTOTYPE_GEMINI_BILLING_VERIFIED !== "true";
}
