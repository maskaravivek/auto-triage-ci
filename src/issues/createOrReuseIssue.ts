import { ClassificationResult, FailureSignals, WorkflowRunContext } from "../types";
import { findDuplicateIssue } from "./findDuplicateIssue";
import { buildIssuePayload } from "./buildIssuePayload";

export async function createOrReuseIssue(
  octokit: { rest: any },
  ctx: WorkflowRunContext,
  signals: FailureSignals,
  classification: ClassificationResult,
  opts: { assignee: string | null; createPlainTriageIssue: boolean },
): Promise<{
  created: boolean;
  reused: boolean;
  issueNumber: number;
  issueUrl: string;
  assignedTo: string | null;
}> {
  const payload = buildIssuePayload(ctx, signals, classification, {
    createPlainTriageIssue: opts.createPlainTriageIssue,
  });

  const dup = await findDuplicateIssue(octokit, ctx, payload.dedupeKey);
  if (dup) {
    let assignedTo: string | null = null;
    if (opts.assignee && !opts.createPlainTriageIssue) {
      try {
        await octokit.rest.issues.addAssignees({
          owner: ctx.owner,
          repo: ctx.repo,
          issue_number: dup.number,
          assignees: [opts.assignee],
        });
        assignedTo = opts.assignee;
      } catch {
        // Ignore assignment failure.
      }
    }
    return {
      created: false,
      reused: true,
      issueNumber: dup.number,
      issueUrl: dup.html_url,
      assignedTo,
    };
  }

  const createParams: any = {
    owner: ctx.owner,
    repo: ctx.repo,
    title: payload.title,
    body: payload.body,
  };
  if (opts.assignee) createParams.assignees = [opts.assignee];

  const created = await octokit.rest.issues.create(createParams);
  const number = created.data.number;
  const htmlUrl = created.data.html_url;
  let assignedTo: string | null = opts.assignee ?? null;

  // If assignment during create failed (some orgs restrict), try a best-effort follow-up.
  if (opts.assignee && (!created.data.assignees || created.data.assignees.length === 0)) {
    try {
      await octokit.rest.issues.addAssignees({
        owner: ctx.owner,
        repo: ctx.repo,
        issue_number: number,
        assignees: [opts.assignee],
      });
      assignedTo = opts.assignee;
    } catch {
      // Ignore assignment failure.
      assignedTo = null;
    }
  }

  return { created: true, reused: false, issueNumber: number, issueUrl: htmlUrl, assignedTo };
}
