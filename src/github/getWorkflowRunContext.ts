import * as fs from "node:fs/promises";
import * as github from "@actions/github";
import { WorkflowRunContext } from "../types";

type WorkflowRunEvent = {
  workflow_run?: {
    id?: number;
    name?: string;
    head_branch?: string;
    head_sha?: string;
    html_url?: string;
    conclusion?: string | null;
  };
  repository?: {
    name?: string;
    owner?: { login?: string };
  };
};

export async function getWorkflowRunContext(): Promise<WorkflowRunContext> {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath) {
    throw new Error("GITHUB_EVENT_PATH is not set. This action must run in GitHub Actions.");
  }

  const raw = await fs.readFile(eventPath, "utf8");
  const event = JSON.parse(raw) as WorkflowRunEvent;
  const run = event.workflow_run;
  if (!run?.id) {
    throw new Error(
      "Missing workflow_run.id in event payload. This action expects a workflow_run trigger.",
    );
  }

  const owner = event.repository?.owner?.login ?? github.context.repo.owner;
  const repo = event.repository?.name ?? github.context.repo.repo;
  const workflowName = run.name ?? "workflow";
  const headBranch = run.head_branch ?? "unknown-branch";
  const headSha = run.head_sha ?? "unknown-sha";
  const htmlUrl = run.html_url ?? `https://github.com/${owner}/${repo}/actions/runs/${run.id}`;

  return {
    owner,
    repo,
    runId: run.id,
    workflowName,
    headBranch,
    headSha,
    htmlUrl,
    conclusion: run.conclusion ?? null,
  };
}

