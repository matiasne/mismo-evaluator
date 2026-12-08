import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { Question } from "../lib/questions";
import { verdictFor } from "../lib/verdict";

const parse = vi.fn();
vi.mock("@anthropic-ai/sdk", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@anthropic-ai/sdk")>();
  class Anthropic extends actual.default {
    messages = { parse } as unknown as InstanceType<typeof actual.default>["messages"];
  }
  return { ...actual, default: Anthropic };
});

const { POST } = await import("../app/api/evaluate-claude/route");
const { evaluateWithClaude, MAX_REASON_CHARS } = await import("../lib/claudeEvaluate");

const request = (body: unknown) =>
  new Request("http://localhost/api/evaluate-claude", { method: "POST", body: JSON.stringify(body) });

const noul: Question = { id: "lia-payment", section: "liabilities", kind: "noul", text: "Every liability has a monthly payment amount.", expected: true };
const choice: Question = { id: "loan-purpose", section: "property", kind: "choice", text: "What is the purpose of the loan?", options: ["Purchase", "Refinance"], expected: "Purchase" };
const score: Question = { id: "completeness", section: "file", kind: "score", text: "How complete is the file?", levels: ["Poor", "Fair", "Good"], minLevel: 1 };

/** What Anthropic's parsed response looks like to the engine: the model's answers and the tokens it billed. */
const claudeSays = (...answers: unknown[]) =>
  parse.mockResolvedValue({ model: "claude-haiku-5-5", usage: { input_tokens: 6000, output_tokens: 700 }, parsed_output: { answers } });

/** The reason the engine keeps for one true / false answer that came with `reason`. */
async function reasonKept(reason: string): Promise<string | undefined> {
  claudeSays({ id: noul.id, kind: "noul", reason, probability: 0.02 });
  return (await evaluateWithClaude("claude-haiku-5-5", {}, [noul])).answers[noul.id].reason;
}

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

  it("returns each answer's reason, and no reason key for an answer that came without one", async () => {
    claudeSays(
      { id: noul.id, kind: "noul", reason: "Lakeshore Card Services has no monthly payment.", probability: 0.03 },
      { id: choice.id, kind: "choice", reason: "", choice: "Purchase", confidence: 0.97 },
    );
    const xml = readFileSync("public/samples/sample-urla.xml", "utf8");
    const response = await POST(request({ model: "claude-haiku-5-5", xml, questions: [noul, choice] }));
    expect(response.status).toBe(200);
    expect(await response.json()).toStrictEqual({
      model: "claude-haiku-5-5",
      answers: {
        [noul.id]: { kind: "noul", probability: 0.03, reason: "Lakeshore Card Services has no monthly payment." },
        [choice.id]: { kind: "choice", choice: "Purchase", confidence: 0.97, probabilities: { Purchase: 0.97 } },
      },
      tokens: { inputTokens: 6000, outputTokens: 700 },
    });
  });
});

describe("Claude's reason for an answer", () => {
  beforeEach(() => {
    parse.mockReset();
    vi.stubEnv("ANTHROPIC_API_KEY", "test-key");
  });

  it("is carried with the answer for every kind", async () => {
    claudeSays(
      { id: noul.id, kind: "noul", reason: "Lakeshore Card Services has no monthly payment.", probability: 0.03 },
      { id: choice.id, kind: "choice", reason: "The loan purpose type is Purchase.", choice: "Purchase", confidence: 0.97 },
      { id: score.id, kind: "score", reason: "Sam Patel has no declarations and one employer has no name.", level: 1, confidence: 0.8 },
    );
    const { answers } = await evaluateWithClaude("claude-haiku-5-5", {}, [noul, choice, score]);
    expect(answers).toStrictEqual({
      [noul.id]: { kind: "noul", probability: 0.03, reason: "Lakeshore Card Services has no monthly payment." },
      [choice.id]: { kind: "choice", choice: "Purchase", confidence: 0.97, probabilities: { Purchase: 0.97 }, reason: "The loan purpose type is Purchase." },
      [score.id]: { kind: "score", score: 1, label: "Fair", confidence: 0.8, probabilities: [0, 0.8, 0], reason: "Sam Patel has no declarations and one employer has no name." },
    });
  });

  it.each([
    ["missing", undefined],
    ["empty", ""],
    ["only whitespace", " \n\t "],
  ])("leaves the answer and its verdict as they were when the reason is %s", async (_, reason) => {
    const given = [
      { id: noul.id, kind: "noul", reason, probability: 0.03 },
      { id: choice.id, kind: "choice", reason, choice: "Purchase", confidence: 0.97 },
      { id: score.id, kind: "score", reason, level: 2, confidence: 0.5 },
    ];
    claudeSays(...given);
    const without = (await evaluateWithClaude("claude-haiku-5-5", {}, [noul, choice, score])).answers;
    // toStrictEqual tells a missing key from an undefined one: the row has nothing to render.
    expect(without).toStrictEqual({
      [noul.id]: { kind: "noul", probability: 0.03 },
      [choice.id]: { kind: "choice", choice: "Purchase", confidence: 0.97, probabilities: { Purchase: 0.97 } },
      [score.id]: { kind: "score", score: 2, label: "Good", confidence: 0.5, probabilities: [0, 0, 0.5] },
    });

    claudeSays(...given.map((answer) => ({ ...answer, reason: "The file settles it." })));
    const explained = (await evaluateWithClaude("claude-haiku-5-5", {}, [noul, choice, score])).answers;
    for (const question of [noul, choice, score]) {
      expect(explained[question.id].reason).toBe("The file settles it.");
      expect(verdictFor(question, explained[question.id])).toBe(verdictFor(question, without[question.id]));
    }
    expect([noul, choice, score].map((question) => verdictFor(question, without[question.id]))).toEqual(["fail", "pass", "review"]);
  });

  it("is put on one line", async () => {
    expect(await reasonKept("  Sam Patel's state is \"Michigan\".\n\nIt is not a two-letter code.  ")).toBe(
      "Sam Patel's state is \"Michigan\". It is not a two-letter code.",
    );
  });

  it("is cut on a whole word, within the limit, when it is too long", async () => {
    const exact = "word ".repeat(MAX_REASON_CHARS / 5).trim();
    expect(exact).toHaveLength(MAX_REASON_CHARS - 1);
    expect(await reasonKept(exact)).toBe(exact);

    const long = await reasonKept("The liability has no payment, ".repeat(40));
    expect(long!.length).toBeLessThanOrEqual(MAX_REASON_CHARS);
    expect(long).toMatch(/^(The liability has no payment, )+The liability has no payment…$/);

    // The limit falls in the middle of a word, so the reason ends on the word before it.
    const midWord = await reasonKept(`${"a".repeat(MAX_REASON_CHARS - 10)} ${"b".repeat(40)}`);
    expect(midWord).toBe(`${"a".repeat(MAX_REASON_CHARS - 10)}…`);
  });

  it("is cut at the limit when it has no word to end on", async () => {
    const unbroken = await reasonKept("x".repeat(MAX_REASON_CHARS * 3));
    expect(unbroken).toBe(`${"x".repeat(MAX_REASON_CHARS - 1)}…`);
    expect(unbroken).toHaveLength(MAX_REASON_CHARS);
  });

  it("never shows a full taxpayer identifier, and leaves other numbers alone", async () => {
    expect(await reasonKept("Robin Patel's SSN is 900-11-4321 and Sam Patel's is 900-22-8765.")).toBe(
      "Robin Patel's SSN is ***-**-4321 and Sam Patel's is ***-**-8765.",
    );
    const untouched = "Robin Patel (***-**-4321) lives in 48104-1234, phone 2485550142 or 248-555-0142, account 000481516.";
    expect(await reasonKept(untouched)).toBe(untouched);
  });

  it("is asked for in the same structured answer, for every kind", async () => {
    claudeSays();
    await evaluateWithClaude("claude-haiku-5-5", {}, [noul]);
    expect(parse).toHaveBeenCalledTimes(1);
    const { schema } = parse.mock.calls[0][0].output_config.format;
    const variants: { properties: Record<string, unknown>; required: string[] }[] = schema.properties.answers.items.anyOf;
    expect(variants.map((variant) => (variant.properties.kind as { const: string }).const)).toEqual(["noul", "choice", "score"]);
    for (const variant of variants) {
      expect(variant.required).toContain("reason");
      expect(variant.properties.reason).toEqual({ type: "string" });
    }
  });
});
