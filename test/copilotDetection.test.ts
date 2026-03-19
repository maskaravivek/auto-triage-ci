import { describe, expect, it } from "vitest";
import {
  inferCopilotAssigneeFromCollaborators,
  inferCopilotAssigneeFromIssues,
} from "../src/copilot/detectCopilotAssignee";

describe("Copilot assignee inference", () => {
  it("prefers the most common copilot-like assignee from issues", () => {
    const inferred = inferCopilotAssigneeFromIssues([
      { assignees: [{ login: "dependabot[bot]", type: "Bot" }] },
      { assignees: [{ login: "github-copilot[bot]", type: "Bot" }] },
      { assignees: [{ login: "github-copilot[bot]", type: "Bot" }] },
      { assignees: [{ login: "copilot", type: "User" }] }
    ]);
    expect(inferred).toBe("github-copilot[bot]");
  });

  it("falls back to collaborators when issues are empty", () => {
    const inferred = inferCopilotAssigneeFromCollaborators([
      { login: "octocat", type: "User" },
      { login: "github-copilot[bot]", type: "Bot" },
    ]);
    expect(inferred).toBe("github-copilot[bot]");
  });
});

