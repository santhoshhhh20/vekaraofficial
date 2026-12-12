import * as Sentry from "@sentry/nextjs";

/** Validate server configuration and initialize error capture on startup. */
export async function register() {
  await import("./lib/env");
  if (process.env.NEXT_RUNTIME === "nodejs") await import("./sentry.server.config");
  if (process.env.NEXT_RUNTIME === "edge") await import("./sentry.edge.config");
}

export const onRequestError = Sentry.captureRequestError;
