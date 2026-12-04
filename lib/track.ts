/**
 * Tell the site's own counter that something happened. No cookies, no
 * identifiers, nothing sent to anyone else: just the name of the event.
 * Safe to call anywhere in the browser; it never throws and never waits.
 */
export type TrackEvent = "visit" | "check" | "jodi" | "guess_right" | "guess_wrong" | "share" | "rank" | "game_box" | "game_love";

export function track(event: TrackEvent): void {
  try {
    if (typeof navigator === "undefined") return;
    if (typeof navigator.sendBeacon === "function" && navigator.sendBeacon("/api/stat", event)) return;
    void fetch("/api/stat", { method: "POST", body: event, keepalive: true }).catch(() => {});
  } catch {
    // Counting is never worth breaking a page for.
  }
}

/** Count this browser tab's visit once. */
export function trackVisit(): void {
  try {
    if (window.sessionStorage.getItem("rfb:visit")) return;
    window.sessionStorage.setItem("rfb:visit", "1");
  } catch {
    // Private mode: count it anyway.
  }
  track("visit");
}
