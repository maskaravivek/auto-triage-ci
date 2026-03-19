import { WorkflowRunContext } from "../types";

export async function fetchWorkflowRunMetadata(
  octokit: { rest: any },
  ctx: WorkflowRunContext,
): Promise<WorkflowRunContext> {
  const res = await octokit.rest.actions.getWorkflowRun({
    owner: ctx.owner,
    repo: ctx.repo,
    run_id: ctx.runId,
  });

  const run = res.data;
  return {
    ...ctx,
    workflowName: run.name ?? ctx.workflowName,
    headBranch: run.head_branch ?? ctx.headBranch,
    headSha: run.head_sha ?? ctx.headSha,
    htmlUrl: run.html_url ?? ctx.htmlUrl,
    conclusion: run.conclusion ?? ctx.conclusion,
  };
}

