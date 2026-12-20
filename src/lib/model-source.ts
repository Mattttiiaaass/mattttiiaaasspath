export function isMeshPath(path: string): boolean {
  return /^(sm|sk)_/i.test(path.split("/").pop() ?? "");
}

export function validRuntimePath(path: string): boolean {
  return path.length > 0 && path.length < 220 &&
    path.split("/").every(part => /^[a-zA-Z0-9_-][a-zA-Z0-9_.-]*$/.test(part) && !part.includes(".."));
}

export function publicModelUrl(value: string): URL {
  const url = new URL(value);
  const manifest = ["fortnite-direct.dillycdn.com", "stormforge.dillycdn.com"].includes(url.hostname) &&
    /^\/manifests\/[a-zA-Z0-9_-]+\.manifest$/.test(url.pathname);
  const chunk = ["egdownload.fastly-edge.com", "download.epicgames.com"].includes(url.hostname) &&
    /^\/Builds\/Fortnite\/CloudDir\/[a-zA-Z0-9_./-]+\.chunk$/.test(url.pathname) && !url.pathname.includes("..");
  if (url.protocol !== "https:" || url.username || url.password || url.port || url.search || url.hash || (!manifest && !chunk)) {
    throw new Error("Unsupported model source");
  }
  return url;
}

export function modelRange(start: string | null, end: string | null): string {
  if (!start || !end || !/^\d+$/.test(start) || !/^\d+$/.test(end)) throw new Error("Invalid byte window");
  const a = Number(start), b = Number(end);
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || a < 0 || b < a || b - a + 1 > 4 * 1024 * 1024) {
    throw new Error("Invalid byte window");
  }
  return `bytes=${a}-${b}`;
}