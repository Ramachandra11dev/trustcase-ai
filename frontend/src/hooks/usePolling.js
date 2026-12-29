import { useEffect, useRef } from "react";

export function usePolling(callback, delayMs, enabled = true) {
  const saved = useRef(callback);
  saved.current = callback;

  useEffect(() => {
    if (!enabled || !delayMs) return;
    const id = setInterval(() => saved.current(), delayMs);
    return () => clearInterval(id);
  }, [delayMs, enabled]);
}
