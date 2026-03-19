import * as core from "@actions/core";
import * as github from "@actions/github";
import { getWorkflowRunContext } from "./github/getWorkflowRunContext";
import { fetchWorkflowRunMetadata } from "./github/fetchWorkflowRunMetadata";
import { getFailedJobs } from "./github/getFailedJobs";
import { getRelevantLogs } from "./github/getRelevantLogs";
import { extractFailureSignals } from "./signals/extractFailureSignals";
import { classifyFailure } from "./classify/classifyFailure";
import { detectCopilotAssignee } from "./copilot/detectCopilotAssignee";
import { createOrReuseIssue } from "./issues/createOrReuseIssue";

function setOutputs(params: {
  createdIssue: boolean;
  issueNumber: number | null;
  eligibleForCopilot: boolean;
  failureType: string;
  summary: string;
}): void {
  core.setOutput("created_issue", String(params.createdIssue));
  core.setOutput("issue_number", params.issueNumber ? String(params.issueNumber) : "");
  core.setOutput("eligible_for_copilot", String(params.eligibleForCopilot));
  core.setOutput("failure_type", params.failureType);
  core.setOutput("summary", params.summary);
}

async function run(): Promise<void> {
  const githubToken = core.getInput("github_token", { required: true });
  const assignAgent = core.getBooleanInput("assign_agent");
  const createIssueForUnqualifiedFailure = core.getBooleanInput(
    "create_issue_for_unqualified_failure",
  );
  const maxLogLinesRaw = core.getInput("max_log_lines") || "200";
  const maxLogLines = Math.max(20, Number.parseInt(maxLogLinesRaw, 10) || 200);

  const octokit = github.getOctokit(githubToken);

  const baseContext = await getWorkflowRunContext();
  const context = await fetchWorkflowRunMetadata(octokit, baseContext).catch(() => baseContext);
  if (context.conclusion !== "failure") {
    setOutputs({
      createdIssue: false,
      issueNumber: null,
      eligibleForCopilot: false,
      failureType: "unknown",
      summary: `Skipped: workflow_run conclusion was ${context.conclusion ?? "null"}.`,
    });
    return;
  }

  const failedJobs = await getFailedJobs(octokit, context);
  if (failedJobs.length === 0) {
    setOutputs({
      createdIssue: false,
      issueNumber: null,
      eligibleForCopilot: false,
      failureType: "unknown",
      summary: "Skipped: no failed jobs found for the workflow run.",
    });
    return;
  }

  const primaryJob = failedJobs[0];
  const logs = await getRelevantLogs(octokit, context, primaryJob, { maxLogLines });
  const signals = extractFailureSignals(context, primaryJob, logs);
  const classification = classifyFailure(signals);

  const shouldCreateIssue =
    classification.eligibleForCopilot || createIssueForUnqualifiedFailure;
  if (!shouldCreateIssue) {
    setOutputs({
      createdIssue: false,
      issueNumber: null,
      eligibleForCopilot: classification.eligibleForCopilot,
      failureType: classification.failureType,
      summary: `No issue created: ${classification.reason}`,
    });
    return;
  }

  const assignee =
    assignAgent && classification.eligibleForCopilot
      ? await detectCopilotAssignee(octokit, context)
      : null;

  const issue = await createOrReuseIssue(octokit, context, signals, classification, {
    assignee,
    createPlainTriageIssue: !classification.eligibleForCopilot,
  });

  const assignedNote = issue.assignedTo ? ` (assignee: ${issue.assignedTo})` : "";
  const summary = issue.reused
    ? `Reused existing issue #${issue.issueNumber}${assignedNote}.`
    : `Created issue #${issue.issueNumber}${assignedNote}.`;

  setOutputs({
    createdIssue: issue.created,
    issueNumber: issue.issueNumber,
    eligibleForCopilot: classification.eligibleForCopilot,
    failureType: classification.failureType,
    summary,
  });
}

run().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  core.setFailed(message);
});
