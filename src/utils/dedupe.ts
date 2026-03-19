import { createHash } from "node:crypto";
import { normalizeForSignature } from "./text";

export function sha256Hex(input: string): string {
  return createHash("sha256").update(input).digest("hex");
}

export function buildDedupeKey(
  headSha: string,
  params: {
    workflowName: string;
    jobName: string;
    stepName: string | null;
    failureType: string;
    primaryErrorLine: string | null;
  },
): string {
  const signature = [
    normalizeForSignature(params.workflowName),
    normalizeForSignature(params.jobName),
    normalizeForSignature(params.stepName ?? ""),
    normalizeForSignature(params.failureType),
    normalizeForSignature(params.primaryErrorLine ?? ""),
  ]
    .filter((s) => s.length > 0)
    .join("|");

  return sha256Hex(`${headSha}|${signature}`).slice(0, 16);
}

