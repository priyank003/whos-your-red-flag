/**
 * Runs in every visitor's browser before the page becomes interactive.
 * It reports errors to the site's own log, at most five per page load.
 */
let sent = 0;

function report(message: string, stack?: string): void {
  if (sent >= 5 || !message) return;
  // Noise from browser extensions and blocked third-party scripts.
  if (/^Script error\.?$|ResizeObserver loop|extension:\/\//i.test(message + (stack ?? ""))) return;
  sent += 1;
  try {
    const body = JSON.stringify({ message, stack, path: window.location.pathname });
    if (!navigator.sendBeacon?.("/api/log", new Blob([body], { type: "application/json" }))) {
      void fetch("/api/log", { method: "POST", body, headers: { "Content-Type": "application/json" }, keepalive: true }).catch(
        () => {},
      );
    }
  } catch {
    // Reporting an error must never cause another one.
  }
}

window.addEventListener("error", (event) => {
  report(event.message || String(event.error), event.error instanceof Error ? event.error.stack : undefined);
});
window.addEventListener("unhandledrejection", (event) => {
  const reason: unknown = event.reason;
  report(
    reason instanceof Error ? reason.message : `Unhandled rejection: ${String(reason)}`,
    reason instanceof Error ? reason.stack : undefined,
  );
});
