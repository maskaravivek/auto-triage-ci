import { WorkflowRunContext } from "../types";

export type MinimalUser = { login: string; type?: string | null };
export type MinimalIssue = { assignees?: MinimalUser[] | null; user?: MinimalUser | null };

export function isCopilotLikeLogin(login: string): boolean {
  return /copilot/i.test(login);
}

export function inferCopilotAssigneeFromIssues(issues: MinimalIssue[]): string | null {
  const counts = new Map<string, number>();
  for (const issue of issues) {
    for (const a of issue.assignees ?? []) {
      if (!a?.login) continue;
      if (!isCopilotLikeLogin(a.login)) continue;
      counts.set(a.login, (counts.get(a.login) ?? 0) + 1);
    }
  }
  const sorted = [...counts.entries()].sort((a, b) => b[1] - a[1]);
  return sorted[0]?.[0] ?? null;
}

export function inferCopilotAssigneeFromCollaborators(collaborators: MinimalUser[]): string | null {
  const match = collaborators.find((c) => isCopilotLikeLogin(c.login));
  return match?.login ?? null;
}

export async function detectCopilotAssignee(
  octokit: { rest: any },
  ctx: WorkflowRunContext,
): Promise<string | null> {
  // Heuristic: look at recent issues and see which Copilot-like assignee is being used in the repo.
  try {
    const issuesResponse = await octokit.rest.issues.listForRepo({
      owner: ctx.owner,
      repo: ctx.repo,
      state: "all",
      per_page: 50,
      sort: "created",
      direction: "desc",
    });
    const inferred = inferCopilotAssigneeFromIssues(issuesResponse.data ?? []);
    if (inferred) return inferred;
  } catch {
    // Ignore and fall through.
  }

  // Fallback: check collaborators for any Copilot-like account.
  try {
    const collabResponse = await octokit.rest.repos.listCollaborators({
      owner: ctx.owner,
      repo: ctx.repo,
      per_page: 100,
    });
    const inferred = inferCopilotAssigneeFromCollaborators(collabResponse.data ?? []);
    if (inferred) return inferred;
  } catch {
    // Ignore and fall through.
  }

  return null;
}

