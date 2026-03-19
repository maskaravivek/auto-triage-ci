import { ClassificationResult, FailureSignals, FailureType } from "../types";

const INELIGIBLE_PATTERNS: Array<{ pattern: RegExp; reason: string }> = [
  { pattern: /\b(ecconnreset|econnreset)\b/i, reason: "Network reset/connection error." },
  { pattern: /\b(etimedout|timed out|timeout)\b/i, reason: "Timeout/network instability." },
  { pattern: /\b(enotfound|eai_again)\b/i, reason: "DNS/network failure." },
  { pattern: /\bsocket hang up\b/i, reason: "Network instability." },
  { pattern: /\bno space left on device\b/i, reason: "Runner disk exhaustion." },
  { pattern: /\bout of disk\b/i, reason: "Runner disk exhaustion." },
  { pattern: /\bresource not accessible by integration\b/i, reason: "Permissions issue." },
  { pattern: /\baccess denied\b/i, reason: "Permissions issue." },
  { pattern: /\bpermission denied\b/i, reason: "Permissions issue." },
  { pattern: /\bsecrets?\b/i, reason: "Likely secrets/permissions issue." },
  { pattern: /\bunauthorized\b/i, reason: "Auth/permissions issue." },
  { pattern: /\bauthentication failed\b/i, reason: "Auth/permissions issue." },
  { pattern: /\bfailed to pull image\b/i, reason: "Service container/registry failure." },
  { pattern: /\bdocker login\b/i, reason: "Registry/auth failure." },
  { pattern: /\brunner (unavailable|lost|offline)\b/i, reason: "Runner outage/infra." },
  { pattern: /\bservice container\b.*\bfailed\b/i, reason: "Service container boot failure." },
  { pattern: /\b(cypress|playwright|selenium)\b/i, reason: "E2E failure (out of v1 scope)." },
];

const FORMATTING_PATTERNS: RegExp[] = [
  /\bprettier\b/i,
  /\bformat(ting)?\b.*\b(check|failed)\b/i,
  /\bgofmt\b/i,
  /\bblack\b/i,
];

const LINT_PATTERNS: RegExp[] = [/\beslint\b/i, /\bstylelint\b/i, /\blint\b.*\b(error|failed)\b/i];

const TYPECHECK_PATTERNS: RegExp[] = [
  /\berror TS\d+:/i,
  /\btype error\b/i,
  /\btsc\b/i,
  /\btypescript\b.*\berror\b/i,
];

const COMPILE_PATTERNS: RegExp[] = [
  /\bcompilation failed\b/i,
  /\bwebpack\b.*\berror\b/i,
  /\bbabel\b.*\berror\b/i,
  /\bsyntaxerror:\b/i,
];

const TEST_PATTERNS: RegExp[] = [
  /\btest suites?:\b/i,
  /\btests?:\s+\d+\s+failed\b/i,
  /^\s*FAIL\s+/m,
  /\bassertionerror\b/i,
  /\bvitest\b/i,
  /\bjest\b/i,
  /\bmocha\b/i,
];

function matchAny(text: string, patterns: RegExp[]): boolean {
  return patterns.some((p) => p.test(text));
}

export function classifyFailure(signals: FailureSignals): ClassificationResult {
  const combined = [
    signals.workflowName,
    signals.jobName,
    signals.stepName ?? "",
    signals.primaryErrorLine ?? "",
    signals.logExcerpt,
  ]
    .join("\n")
    .slice(0, 200_000); // safety limit

  for (const rule of INELIGIBLE_PATTERNS) {
    if (rule.pattern.test(combined)) {
      return {
        eligibleForCopilot: false,
        failureType: "ineligible",
        reason: rule.reason,
      };
    }
  }

  if (matchAny(combined, FORMATTING_PATTERNS)) {
    return {
      eligibleForCopilot: true,
      failureType: "formatting",
      reason: "Formatting failure detected.",
    };
  }

  if (matchAny(combined, LINT_PATTERNS)) {
    return { eligibleForCopilot: true, failureType: "lint", reason: "Lint failure detected." };
  }

  if (matchAny(combined, TYPECHECK_PATTERNS)) {
    return {
      eligibleForCopilot: true,
      failureType: "typecheck",
      reason: "Typecheck/TypeScript error detected.",
    };
  }

  if (matchAny(combined, COMPILE_PATTERNS)) {
    return { eligibleForCopilot: true, failureType: "compile", reason: "Compile error detected." };
  }

  if (matchAny(combined, TEST_PATTERNS)) {
    return { eligibleForCopilot: true, failureType: "test", reason: "Test failure detected." };
  }

  return {
    eligibleForCopilot: false,
    failureType: "unknown",
    reason: "No eligible failure patterns matched.",
  };
}
