import { describe, expect, it } from "vitest";
import { CLAUDE_MODELS, claudeModelSchema, DEFAULT_CLAUDE_MODEL, parseClaudeModel } from "../lib/claudeModels";

describe("Claude models", () => {
  it("offers exactly Haiku, Sonnet and Opus 5.5, starting on Haiku", () => {
    expect(CLAUDE_MODELS.map((model) => model.id)).toEqual(["claude-haiku-5-5", "claude-sonnet-5-5", "claude-opus-5-5"]);
    expect(DEFAULT_CLAUDE_MODEL).toBe("claude-haiku-5-5");
  });

  it("restores a saved model and falls back to Haiku for anything else", () => {
    expect(parseClaudeModel("claude-opus-5-5")).toBe("claude-opus-5-5");
    expect(parseClaudeModel("claude-sonnet-5-5")).toBe("claude-sonnet-5-5");
    expect(parseClaudeModel(null)).toBe("claude-haiku-5-5");
    expect(parseClaudeModel(undefined)).toBe("claude-haiku-5-5");
    expect(parseClaudeModel("")).toBe("claude-haiku-5-5");
    expect(parseClaudeModel("claude-fable-5-1")).toBe("claude-haiku-5-5");
    expect(parseClaudeModel("claude-opus-5-5-20261101")).toBe("claude-haiku-5-5");
  });

  it("accepts only the three models", () => {
    expect(claudeModelSchema.safeParse("claude-sonnet-5-5").success).toBe(true);
    for (const model of ["claude-fable-5-1", "gpt-4", "claude-haiku-4-5", "", null, undefined, 5]) {
      expect(claudeModelSchema.safeParse(model).success).toBe(false);
    }
  });
});
