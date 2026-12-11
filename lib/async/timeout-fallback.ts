/**
 * Races an async data loader against a soft deadline and falls back cleanly on timeout or error
 * so public storefront rendering stays responsive during upstream network stalls.
 */
export async function withTimeoutFallback<T>(
  loader: Promise<T>,
  fallback: T,
  timeoutMs = 4500,
): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const safeLoader = loader.catch(() => fallback);
  const timeoutPromise = new Promise<T>((resolve) => {
    timer = setTimeout(() => resolve(fallback), timeoutMs);
    if (typeof timer === "object" && timer !== null && "unref" in timer && typeof timer.unref === "function") {
      timer.unref();
    }
  });
  try {
    return await Promise.race([safeLoader, timeoutPromise]);
  } finally {
    if (timer !== undefined) clearTimeout(timer);
  }
}
