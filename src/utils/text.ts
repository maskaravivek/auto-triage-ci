const ERRORISH = [
  /\berror\b/i,
  /\bfail(ed)?\b/i,
  /\bassertionerror\b/i,
  /\bexception\b/i,
  /\berror TS\d+:\b/i,
];

export function safeTruncate(text: string, maxLen: number): string {
  if (text.length <= maxLen) return text;
  return `${text.slice(0, Math.max(0, maxLen - 1))}…`;
}

export function normalizeForSignature(text: string): string {
  const PATH_WITH_EXT =
    /(?:\.\.?[\\/])?(?:[A-Za-z]:\\|\/)?(?:[^\s:()]+[\\/])+[^\s:()]+\.[A-Za-z0-9]+/g;

  return text
    .toLowerCase()
    .replace(PATH_WITH_EXT, (match) => {
      const cleaned = match
        .replace(/^[a-z]:\\/i, "")
        .replace(/^\/+/, "")
        .replaceAll("\\", "/")
        .replace(/^\.?\//, "");
      const parts = cleaned.split("/").filter(Boolean);
      if (parts.length <= 2) return parts.join("/");
      return parts.slice(-2).join("/");
    })
    .replace(/[0-9a-f]{7,40}/g, "<sha>")
    .replace(/:\d+:\d+/g, ":X:X")
    .replace(/:\d+/g, ":X")
    .replace(/\s+/g, " ")
    .trim();
}

export function trimLogToMaxLines(fullText: string, maxLines: number): string {
  const lines = fullText.split(/\r?\n/);
  if (lines.length <= maxLines) return fullText.trimEnd();

  const lower = lines.map((l) => l.toLowerCase());
  let pivot = -1;
  for (let i = lower.length - 1; i >= 0; i--) {
    if (ERRORISH.some((p) => p.test(lower[i]))) {
      pivot = i;
      break;
    }
  }

  if (pivot === -1) {
    return lines.slice(-maxLines).join("\n").trimEnd();
  }

  const half = Math.floor(maxLines / 2);
  const start = Math.max(0, pivot - half);
  const end = Math.min(lines.length, start + maxLines);
  return lines.slice(start, end).join("\n").trimEnd();
}

export function pickPrimaryErrorLine(excerpt: string): string | null {
  const lines = excerpt.split(/\r?\n/);
  for (let i = lines.length - 1; i >= 0; i--) {
    const line = lines[i].trim();
    if (!line) continue;
    if (ERRORISH.some((p) => p.test(line))) return line.slice(0, 500);
  }
  return null;
}
