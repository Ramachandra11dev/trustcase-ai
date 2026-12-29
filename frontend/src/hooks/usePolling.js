import { useEffect, useRef } from "react";

function getPreferredPollMs(fallbackMs) {
  try {
    const prefs = JSON.parse(localStorage.getItem("trustcase_ui_prefs") || "{}");
    const parsed = Number(prefs.pollInterval);
    if (Number.isFinite(parsed) && parsed >= 500 && parsed <= 10000) {
      return parsed;
    }
  } catch {
    // ignore storage errors
  }
  return fallbackMs;
}

export function usePolling(callback, delayMs = 1500, enabled = true) {
  const saved = useRef(callback);
  saved.current = callback;

  useEffect(() => {
    const effective = getPreferredPollMs(delayMs);
    if (!enabled || !effective) return;
    const id = setInterval(() => saved.current(), effective);
    return () => clearInterval(id);
  }, [delayMs, enabled]);
}
