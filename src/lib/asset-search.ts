export const COPIED_ASSETS_KEY = "fn-path-finder:copied-assets:v1";

export function searchWords(value: string): string[] {
  return value.toLowerCase().split(/[\s,]+/).filter(Boolean);
}

export function matchesAsset(path: string, included: string[], excluded: string[], prefix: string | null): boolean {
  const lower = path.toLowerCase();
  if (!included.every(word => lower.includes(word))) return false;
  if (excluded.some(word => lower.includes(word))) return false;
  return !prefix || (lower.split("/").pop() ?? lower).startsWith(prefix);
}

export function readCopiedAssets(value: string | null): Set<string> {
  try {
    const parsed: unknown = JSON.parse(value ?? "[]");
    return new Set(Array.isArray(parsed) ? parsed.filter((path): path is string => typeof path === "string") : []);
  } catch {
    return new Set();
  }
}