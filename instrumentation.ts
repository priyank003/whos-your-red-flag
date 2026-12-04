import type { Instrumentation } from "next";

/**
 * Every error the server catches while handling a request ends up here. It is
 * written to the log as one line, and kept in Redis so it can still be read
 * after Vercel's own logs have expired.
 */
export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  const message = err instanceof Error ? err.message : String(err);
  const digest = typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined;
  const path = request.path.split("?")[0];
  const detail = [
    `${request.method} ${context.routePath}`,
    context.routeType,
    digest && `digest ${digest}`,
    err instanceof Error && err.stack ? err.stack.split("\n").slice(1, 4).join(" ").trim() : "",
  ]
    .filter(Boolean)
    .join(" | ")
    .slice(0, 700);
  console.error("[server]", JSON.stringify({ message, path, detail }));
  try {
    const { count, logError } = await import("@/lib/stats");
    await logError({ at: new Date().toISOString(), where: "server", message: message.slice(0, 300), path, detail });
    await count("error_server");
  } catch {
    // The console line above is still there.
  }
};
