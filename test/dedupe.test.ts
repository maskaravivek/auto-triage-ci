import { describe, expect, it } from "vitest";
import { buildDedupeKey } from "../src/utils/dedupe";

describe("buildDedupeKey", () => {
  it("is stable across line number/path noise", () => {
    const sha = "b".repeat(40);
    const base = {
      workflowName: "CI",
      jobName: "test",
      stepName: "unit",
      failureType: "test",
      primaryErrorLine: "src/foo.test.ts:123:45 AssertionError: expected 1 to be 2",
    };

    const key1 = buildDedupeKey(sha, base);
    const key2 = buildDedupeKey(sha, {
      ...base,
      primaryErrorLine: "/home/runner/work/repo/src/foo.test.ts:999:1 AssertionError: expected 1 to be 2",
    });

    expect(key1).toEqual(key2);
  });

  it("changes when sha changes", () => {
    const key1 = buildDedupeKey("c".repeat(40), {
      workflowName: "CI",
      jobName: "lint",
      stepName: "eslint",
      failureType: "lint",
      primaryErrorLine: "ESLint found 1 problem",
    });
    const key2 = buildDedupeKey("d".repeat(40), {
      workflowName: "CI",
      jobName: "lint",
      stepName: "eslint",
      failureType: "lint",
      primaryErrorLine: "ESLint found 1 problem",
    });

    expect(key1).not.toEqual(key2);
  });
});

