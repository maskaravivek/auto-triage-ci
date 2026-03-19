import { ClassificationResult, FailureSignals, WorkflowRunContext } from "../types";
import { buildDedupeKey } from "../utils/dedupe";
import { safeTruncate } from "../utils/text";

export function buildIssuePayload(
  ctx: WorkflowRunContext,
  signals: FailureSignals,
  classification: ClassificationResult,
  opts: { createPlainTriageIssue: boolean },
): { title: string; body: string; dedupeKey: string } {
  const dedupeKey = buildDedupeKey(ctx.headSha, {
    workflowName: signals.workflowName,
    jobName: signals.jobName,
    stepName: signals.stepName,
    failureType: classification.failureType,
    primaryErrorLine: signals.primaryErrorLine,
  });

  const baseTitle = `${opts.createPlainTriageIssue ? "CI failure (triage)" : "CI"} ${
    classification.failureType
  }: ${signals.workflowName} / ${signals.jobName}`;
  const title = safeTruncate(baseTitle, 240);

  const excerpt = signals.logExcerpt.trim().length
    ? signals.logExcerpt.trim()
    : "(Log excerpt unavailable.)";

  const copilotInstructions = opts.createPlainTriageIssue
    ? ""
    : [
        "## Copilot instructions",
        "- Make the smallest safe fix to restore CI.",
        "- Avoid unrelated refactors and behavior changes.",
        "- Preserve existing behavior unless the failing test indicates otherwise.",
        "- Add/update tests if appropriate.",
        "- In the PR description, explain root cause clearly and reference this issue.",
        "",
      ].join("\n");

  const lines: string[] = [
    `<!-- auto-triage-ci:key=${dedupeKey} sha=${ctx.headSha} run_id=${ctx.runId} -->`,
    "",
    "## Summary",
    `- Failure type: \`${classification.failureType}\``,
    `- Eligible for Copilot: \`${classification.eligibleForCopilot}\``,
    `- Reason: ${classification.reason}`,
    `- Workflow: **${signals.workflowName}**`,
    `- Branch: \`${signals.headBranch}\``,
    `- Commit: \`${signals.headSha}\``,
    `- Run: ${signals.runUrl}`,
    "",
    "## Where it failed",
    `- Job: **${signals.jobName}** (${signals.jobUrl})`,
    `- Step: ${signals.stepName ? `**${signals.stepName}**` : "_unknown_"}`,
    `- Primary error: ${
      signals.primaryErrorLine ? `\`${safeTruncate(signals.primaryErrorLine, 240)}\`` : "_unknown_"
    }`,
    "",
    "## Log excerpt",
    "```text",
    excerpt,
    "```",
    "",
  ];

  if (copilotInstructions.trim().length > 0) {
    lines.push(copilotInstructions.trimEnd());
  }

  const body = lines.join("\n");

  return { title, body, dedupeKey };
}
