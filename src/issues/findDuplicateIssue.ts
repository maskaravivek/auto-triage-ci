import { WorkflowRunContext } from "../types";

export async function findDuplicateIssue(
  octokit: { rest: any },
  ctx: WorkflowRunContext,
  dedupeKey: string,
): Promise<{ number: number; html_url: string } | null> {
  const q = `repo:${ctx.owner}/${ctx.repo} is:issue is:open "auto-triage-ci:key=${dedupeKey}"`;
  const result = await octokit.rest.search.issuesAndPullRequests({ q, per_page: 5 });
  const item = result.data.items?.[0];
  if (!item) return null;
  return { number: item.number, html_url: item.html_url };
}

