import Anthropic from "@anthropic-ai/sdk";

// Claude is optional. Without ANTHROPIC_API_KEY the game still works fully;
// only the end-of-round "how these words connect" note is skipped.
const client = process.env.ANTHROPIC_API_KEY ? new Anthropic() : null;
export const claudeEnabled = Boolean(client);

/**
 * Writes one short sentence explaining why the closest guesses relate to the
 * secret word. Returns null when Claude is not configured or the call fails.
 */
export async function explainRound(secret, closestGuesses) {
  if (!client) return null;
  try {
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 1024,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "low" },
      system:
        "You write one playful, factual sentence (max 30 words) for a word game's results screen. No emojis.",
      messages: [
        {
          role: "user",
          content: `Secret word: "${secret}". Players' closest guesses: ${closestGuesses
            .map((g) => `"${g}"`)
            .join(", ")}. Explain in one sentence how these guesses connect to the secret word.`,
        },
      ],
    });
    if (response.stop_reason === "refusal") return null;
    return response.content
      .filter((b) => b.type === "text")
      .map((b) => b.text)
      .join("")
      .trim();
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      console.warn(`[claude] API error ${error.status}: ${error.message}`);
    } else {
      console.warn("[claude] request failed:", error.message);
    }
    return null;
  }
}
