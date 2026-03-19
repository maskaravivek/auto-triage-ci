import { FailedJob, WorkflowRunContext } from "../types";

export async function getFailedJobs(
  octokit: { paginate: any; rest: any },
  ctx: WorkflowRunContext,
): Promise<FailedJob[]> {
  const jobs = (await octokit.paginate(octokit.rest.actions.listJobsForWorkflowRun, {
    owner: ctx.owner,
    repo: ctx.repo,
    run_id: ctx.runId,
    per_page: 100,
  })) as Array<any>;

  const failures = jobs.filter((job) => job && job.conclusion === "failure");
  const cancellations =
    failures.length > 0 ? [] : jobs.filter((job) => job && job.conclusion === "cancelled");

  const failed = [...failures, ...cancellations]
    .map(
      (job): FailedJob => ({
        id: job.id,
        name: job.name,
        htmlUrl: job.html_url,
        conclusion: job.conclusion ?? null,
        steps: Array.isArray(job.steps)
          ? job.steps.map((s: any) => ({
              name: String(s.name ?? "step"),
              number: Number(s.number ?? 0),
              status: s.status ?? null,
              conclusion: s.conclusion ?? null,
            }))
          : [],
      }),
    );

  return failed;
}
