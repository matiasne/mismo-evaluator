import { describe, expect, it } from "vitest";
import { claudeModel } from "../lib/claudeModels";
import { costUsd, formatCost, formatDuration, formatUsdAmount, pricedAs } from "../lib/cost";

describe("cost", () => {
  it("prices Jev at $0.042 per million input tokens", () => {
    const jev = (inputTokens: number) => ({ inputTokens, outputTokens: 0 });
    expect(costUsd("jev", jev(1_000_000))).toBeCloseTo(0.042);
    expect(formatCost("jev", jev(28_300))).toBe("$0.0012 (28,300 input tokens)");
    expect(formatCost("jev", jev(500_000))).toBe("$0.021 (500,000 input tokens)");
    expect(formatCost("jev", jev(100))).toBe("under $0.0001 (100 input tokens)");
    expect(formatCost("jev", jev(0))).toBe("$0.0000 (0 input tokens)");
    expect(formatCost("jev", null)).toBe("cost not reported");
  });

  it("prices Haiku at $0.10 per million input tokens and $0.50 per million output tokens", () => {
    expect(costUsd("haiku", { inputTokens: 1_000_000, outputTokens: 0 })).toBeCloseTo(0.1);
    expect(costUsd("haiku", { inputTokens: 0, outputTokens: 1_000_000 })).toBeCloseTo(0.5);
    expect(formatUsdAmount(costUsd("haiku", { inputTokens: 3_000, outputTokens: 400 }))).toBe("$0.0005");
    expect(formatCost("haiku", { inputTokens: 60_000, outputTokens: 5_000 })).toBe("$0.0085 (60,000 in · 5,000 out)");
  });

  it("prices Sonnet at $2 / $10 and Opus at $4 / $20 per million input / output tokens", () => {
    expect(costUsd("sonnet", { inputTokens: 1_000_000, outputTokens: 0 })).toBeCloseTo(2);
    expect(costUsd("sonnet", { inputTokens: 0, outputTokens: 1_000_000 })).toBeCloseTo(10);
    expect(formatCost("sonnet", { inputTokens: 60_000, outputTokens: 5_000 })).toBe("$0.170 (60,000 in · 5,000 out)");
    expect(costUsd("opus", { inputTokens: 1_000_000, outputTokens: 0 })).toBeCloseTo(4);
    expect(costUsd("opus", { inputTokens: 0, outputTokens: 1_000_000 })).toBeCloseTo(20);
    expect(formatCost("opus", { inputTokens: 60_000, outputTokens: 5_000 })).toBe("$0.340 (60,000 in · 5,000 out)");
  });

  it("prices the Claude engine as the model that ran", () => {
    expect(pricedAs("claude", claudeModel("claude-haiku-5-5"))).toBe("haiku");
    expect(pricedAs("claude", claudeModel("claude-sonnet-5-5"))).toBe("sonnet");
    expect(pricedAs("claude", claudeModel("claude-opus-5-5"))).toBe("opus");
    expect(pricedAs("jev", claudeModel("claude-opus-5-5"))).toBe("jev");
  });

  it("formats durations", () => {
    expect(formatDuration(420.4)).toBe("420 ms");
    expect(formatDuration(2440)).toBe("2.4 s");
  });
});
