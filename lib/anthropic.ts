import Anthropic from "@anthropic-ai/sdk";

/**
 * Zero-arg construction resolves credentials from the environment
 * (ANTHROPIC_API_KEY, ANTHROPIC_AUTH_TOKEN, or an `ant auth login` profile).
 * Set ANTHROPIC_API_KEY in .env.local — see .env.local.example.
 */
export const anthropic = new Anthropic();
