import * as Sentry from "@sentry/nextjs";

Sentry.init({
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN,
  environment: process.env.NEXT_PUBLIC_SENTRY_ENVIRONMENT ?? process.env.NODE_ENV,
  release: process.env.NEXT_PUBLIC_SENTRY_RELEASE,
  beforeSend(event) {
    delete event.request;
    delete event.user;
    delete event.breadcrumbs;
    delete event.extra;
    delete event.contexts;
    delete event.tags;
    delete event.transaction;
    if (event.exception?.values) for (const value of event.exception.values) {
      if (value.stacktrace?.frames) for (const frame of value.stacktrace.frames) delete frame.vars;
    }
    if (event.exception?.values) for (const value of event.exception.values) value.value = "[REDACTED]";
    if (event.message) event.message = "[REDACTED]";
    return event;
  },
});
