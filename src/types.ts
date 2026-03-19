export type FailureType =
  | "lint"
  | "formatting"
  | "typecheck"
  | "compile"
  | "test"
  | "ineligible"
  | "unknown";

export interface WorkflowRunContext {
  owner: string;
  repo: string;
  runId: number;
  workflowName: string;
  headSha: string;
  headBranch: string;
  htmlUrl: string;
  conclusion: string | null;
}

export interface JobStep {
  name: string;
  number: number;
  status: string | null;
  conclusion: string | null;
}

export interface FailedJob {
  id: number;
  name: string;
  htmlUrl: string;
  conclusion: string | null;
  steps: JobStep[];
}

export interface RelevantLogs {
  excerpt: string;
  excerptLineCount: number;
  source: "job-logs" | "unavailable";
  warning?: string;
}

export interface FailureSignals {
  workflowName: string;
  headBranch: string;
  headSha: string;
  runUrl: string;
  jobName: string;
  jobUrl: string;
  stepName: string | null;
  primaryErrorLine: string | null;
  logExcerpt: string;
}

export interface ClassificationResult {
  eligibleForCopilot: boolean;
  failureType: FailureType;
  reason: string;
}

export interface IssueResult {
  created: boolean;
  issueNumber: number;
  issueUrl: string;
  reused: boolean;
}
