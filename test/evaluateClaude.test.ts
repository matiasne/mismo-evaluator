import { beforeEach, describe, expect, it, vi } from "vitest";

const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  class Anthropic extends actual.default {
    messages = { parse } as unknown as InstanceType<typeof actual.default>["messages"];
  }
  return { ...actual, default: Anthropic };
});

const { POST } = await import("../app/api/evaluate-claude/route");

const request = (body: unknown) =>
  new Request("http://localhost/api/evaluate-claude", { method: "POST", body: JSON.stringify(body) });

describe("POST /api/evaluate-claude", () => {
  beforeEach(() => {
    parse.mockReset();
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  });

  it.each(["claude-fable-5-1", "gpt-4", "claude-haiku-5-5-20261001", undefined])("rejects model %s with a 400 and never calls Anthropic", async (model) => {
    const response = await POST(request({ model, xml: "<MESSAGE/>", questions: [] }));
    expect(response.status).toBe(400);
    expect((await response.json()).error).toMatch(/claude-haiku-5-5, claude-sonnet-5-5, claude-opus-5-5/);
    expect(parse).not.toHaveBeenCalled();
  });
});
