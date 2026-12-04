"use client";

import { useEffect } from "react";
import { trackVisit } from "@/lib/track";

/** Counts one visit per browser tab. Renders nothing. */
export function Pulse() {
  useEffect(() => {
    trackVisit();
  }, []);
  return null;
}
