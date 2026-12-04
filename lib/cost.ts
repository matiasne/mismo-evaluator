import type { ClaudeModel, ClaudeModelKey } from "./claudeModels";

/** The two engines that can evaluate a file. Claude runs whichever model the person chose. */
export const ENGINES = ["jev", "claude"] as const;

export type Engine = (typeof ENGINES)[number];

export const engineLabel = (engine: Engine, model: ClaudeModel) => (engine === "jev" ? "Jev" : `Claude ${model.name}`);

/** What a run's tokens are priced as: Jev, or the Claude model that ran. */
export type Priced = "jev" | ClaudeModelKey;

export const pricedAs = (engine: Engine, model: ClaudeModel): Priced => (engine === "jev" ? "jev" : model.key);

export interface Tokens {
  inputTokens: number;
  /** For Claude this includes the model's thinking. */
  outputTokens: number;
}

/**
 * List prices in USD per million tokens.
 * Jev bills input only (https://docs.typesafe.ai/models).
 * Claude is the 5.5 generation; Haiku's price is for prompts up to 100,000 tokens (https://platform.claude.com/docs/en/about-claude/pricing).
 */
export const USD_PER_MILLION_TOKENS: Record<Priced, { input: number; output: number }> = {
  jev: { input: 0.042, output: 0 },
  haiku: { input: 0.1, output: 0.5 },
  sonnet: { input: 2, output: 10 },
  opus: { input: 4, output: 20 },
};

export const costUsd = (priced: Priced, { inputTokens, outputTokens }: Tokens) =>
  (inputTokens * USD_PER_MILLION_TOKENS[priced].input + outputTokens * USD_PER_MILLION_TOKENS[priced].output) / 1_000_000;

export function formatUsdAmount(usd: number): string {
  // Evaluations cost fractions of a cent, so keep enough digits to show a real number.
  const digits = usd >= 1 ? 2 : usd >= 0.01 ? 3 : 4;
  return usd > 0 && usd < 0.0001 ? "under $0.0001" : `$${usd.toFixed(digits)}`;
}

const count = (tokens: number) => tokens.toLocaleString("en-US");

export const formatTokens = ({ inputTokens, outputTokens }: Tokens) =>
  outputTokens > 0 ? `${count(inputTokens)} in · ${count(outputTokens)} out` : `${count(inputTokens)} input tokens`;

export function formatCost(priced: Priced, tokens: Tokens | null): string {
  if (tokens === null) return "cost not reported";
  return `${formatUsdAmount(costUsd(priced, tokens))} (${formatTokens(tokens)})`;
}

export const formatDuration = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${(ms / 1000).toFixed(1)} s`);
