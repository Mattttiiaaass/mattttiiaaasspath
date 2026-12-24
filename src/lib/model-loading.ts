/** A missing texture must never leave an already drawn model loading forever. */
export function waitForMaterials<T>(promise: Promise<T> | undefined, signal: AbortSignal, timeoutMs = 45_000): Promise<T | null> {
  if (!promise) return Promise.resolve(null);
  return new Promise((resolve) => {
    let settled = false;
    const finish = (value: T | null) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      signal.removeEventListener("abort", onAbort);
      resolve(value);
    };
    const onAbort = () => finish(null);
    const timer = setTimeout(onAbort, timeoutMs);
    signal.addEventListener("abort", onAbort, { once: true });
    promise.then(finish, () => finish(null));
    if (signal.aborted) finish(null);
  });
}