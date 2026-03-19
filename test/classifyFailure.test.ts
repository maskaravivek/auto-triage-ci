import { describe, expect, it } from "vitest";
import { classifyFailure } from "../src/classify/classifyFailure";
import { FailureSignals } from "../src/types";

function mkSignals(logExcerpt: string, overrides: Partial<FailureSignals> = {}): FailureSignals {
  return {
    workflowName: "CI",
    headBranch: "main",
    headSha: "a".repeat(40),
    runUrl: "https://example.com/run/1",
    jobName: "build",
    jobUrl: "https://example.com/job/1",
    stepName: "step",
    primaryErrorLine: null,
    logExcerpt,
    ...overrides,
  };
}

describe("classifyFailure", () => {
  it("classifies eslint as lint", () => {
    const res = classifyFailure(mkSignals("ESLint found 2 problems (2 errors, 0 warnings)"));
    expect(res.eligibleForCopilot).toBe(true);
    expect(res.failureType).toBe("lint");
  });

  it("classifies prettier as formatting", () => {
    const res = classifyFailure(mkSignals("prettier --check .\nCode style issues found."));
    expect(res.eligibleForCopilot).toBe(true);
    expect(res.failureType).toBe("formatting");
  });

  it("classifies TypeScript errors as typecheck", () => {
    const res = classifyFailure(mkSignals("src/x.ts(1,2): error TS2322: Type 'x' is not assignable"));
    expect(res.eligibleForCopilot).toBe(true);
    expect(res.failureType).toBe("typecheck");
  });

  it("classifies test failures as test", () => {
    const res = classifyFailure(
      mkSignals("FAIL  src/foo.test.ts\nTest Suites: 1 failed, 1 total\nAssertionError: expected"),
    );
    expect(res.eligibleForCopilot).toBe(true);
    expect(res.failureType).toBe("test");
  });

  it("marks network failures as ineligible", () => {
    const res = classifyFailure(mkSignals("npm ERR! code ECONNRESET\nsocket hang up"));
    expect(res.eligibleForCopilot).toBe(false);
    expect(res.failureType).toBe("ineligible");
  });

  it("marks e2e failures as ineligible", () => {
    const res = classifyFailure(mkSignals("Running cypress tests\nFAIL"));
    expect(res.eligibleForCopilot).toBe(false);
    expect(res.failureType).toBe("ineligible");
  });
});
