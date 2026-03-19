import { FailedJob, FailureSignals, RelevantLogs, WorkflowRunContext } from "../types";
import { pickPrimaryErrorLine } from "../utils/text";

export function extractFailureSignals(
  ctx: WorkflowRunContext,
  job: FailedJob,
  logs: RelevantLogs,
): FailureSignals {
  const failedStep =
    job.steps.find((s) => s.conclusion === "failure") ??
    job.steps.find((s) => s.conclusion === "cancelled") ??
    null;

  const stepName = failedStep?.name ?? null;
  const primaryErrorLine = pickPrimaryErrorLine(logs.excerpt);

  return {
    workflowName: ctx.workflowName,
    headBranch: ctx.headBranch,
    headSha: ctx.headSha,
    runUrl: ctx.htmlUrl,
    jobName: job.name,
    jobUrl: job.htmlUrl,
    stepName,
    primaryErrorLine,
    logExcerpt: logs.excerpt,
  };
}
