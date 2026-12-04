import { z } from "zod";

/** The Claude models that can run the comparison. Their prices are in lib/cost.ts, under `key`. */
export const CLAUDE_MODELS = [
  { key: "haiku", id: "claude-haiku-5-5", name: "Haiku", label: "Claude Haiku 5.5" },
  { key: "sonnet", id: "claude-sonnet-5-5", name: "Sonnet", label: "Claude Sonnet 5.5" },
  { key: "opus", id: "claude-opus-5-5", name: "Opus", label: "Claude Opus 5.5" },
] as const;

export type ClaudeModel = (typeof CLAUDE_MODELS)[number];
export type ClaudeModelId = ClaudeModel["id"];
export type ClaudeModelKey = ClaudeModel["key"];

export const DEFAULT_CLAUDE_MODEL: ClaudeModelId = "claude-haiku-5-5";

export const CLAUDE_MODEL_KEY = "mismo-evaluator:claude-model:v1";

const IDS = CLAUDE_MODELS.map((model) => model.id) as [ClaudeModelId, ...ClaudeModelId[]];

/** Only these model ids are accepted by the Claude evaluate route. */
export const claudeModelSchema = z.enum(IDS);

export const claudeModel = (id: ClaudeModelId): ClaudeModel => CLAUDE_MODELS.find((model) => model.id === id)!;

/** The saved choice, or Haiku when nothing (or something unknown) is saved. */
export function parseClaudeModel(raw: string | null | undefined): ClaudeModelId {
  const parsed = claudeModelSchema.safeParse(raw);
  return parsed.success ? parsed.data : DEFAULT_CLAUDE_MODEL;
}
