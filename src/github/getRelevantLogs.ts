import AdmZip from "adm-zip";
import { FailedJob, RelevantLogs, WorkflowRunContext } from "../types";
import { trimLogToMaxLines } from "../utils/text";

async function downloadJobLogZipBuffer(
  octokit: { request: any },
  params: { owner: string; repo: string; jobId: number },
): Promise<Buffer> {
  const response = await octokit.request(
    "GET /repos/{owner}/{repo}/actions/jobs/{job_id}/logs",
    {
      owner: params.owner,
      repo: params.repo,
      job_id: params.jobId,
      request: { redirect: "manual" } as any,
    },
  );

  const location: string | undefined = response?.headers?.location;
  if (location) {
    const res = await fetch(location);
    if (!res.ok) {
      throw new Error(`Failed to fetch logs redirect: ${res.status} ${res.statusText}`);
    }
    const ab = await res.arrayBuffer();
    return Buffer.from(ab);
  }

  const data = response?.data;
  if (data instanceof ArrayBuffer) return Buffer.from(data);
  if (Buffer.isBuffer(data)) return data;
  if (typeof data === "string") return Buffer.from(data, "binary");

  throw new Error("Unexpected response while downloading job logs.");
}

function unzipLogs(zipBuffer: Buffer): string {
  const zip = new AdmZip(zipBuffer);
  const entries = zip
    .getEntries()
    .filter((e: any) => !e.isDirectory)
    .sort((a: any, b: any) => String(a.entryName).localeCompare(String(b.entryName)));

  const parts: string[] = [];
  for (const entry of entries as any[]) {
    const text = entry.getData().toString("utf8");
    if (text.trim().length > 0) parts.push(text);
  }
  return parts.join("\n");
}

export async function getRelevantLogs(
  octokit: { request: any },
  ctx: WorkflowRunContext,
  job: FailedJob,
  opts: { maxLogLines: number },
): Promise<RelevantLogs> {
  try {
    const zipBuf = await downloadJobLogZipBuffer(octokit, {
      owner: ctx.owner,
      repo: ctx.repo,
      jobId: job.id,
    });
    const fullText = unzipLogs(zipBuf);
    const excerpt = trimLogToMaxLines(fullText, opts.maxLogLines);
    return {
      excerpt,
      excerptLineCount: excerpt.split("\n").length,
      source: "job-logs",
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    return {
      excerpt: "",
      excerptLineCount: 0,
      source: "unavailable",
      warning: message,
    };
  }
}
