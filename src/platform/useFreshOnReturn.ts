import { useEffect, useState } from "react";

const LIVE_HOST = "cashil.dev";
const STALE_AFTER_MS = 2 * 60 * 1000;
const FIRST_INPUTS = ["pointermove", "pointerdown", "touchstart", "keydown", "scroll"] as const;

export type Fresh<T> = { state: "waiting" } | { state: "failed" } | { state: "loaded"; value: T };

function onceTheVisitorIsHere(start: () => void): () => void {
  if (window.location.hostname === LIVE_HOST) {
    start();
    return () => {};
  }
  const stop = () => FIRST_INPUTS.forEach((event) => window.removeEventListener(event, begin));
  const begin = () => {
    stop();
    start();
  };
  FIRST_INPUTS.forEach((event) => window.addEventListener(event, begin, { passive: true }));
  return stop;
}

export function useFreshOnReturn<T>(load: () => Promise<T>): Fresh<T> {
  const [fresh, setFresh] = useState<Fresh<T>>({ state: "waiting" });

  useEffect(() => {
    let left = false;
    let askedAt = -Infinity;
    const refresh = () => {
      if (document.hidden || Date.now() - askedAt < STALE_AFTER_MS) return;
      askedAt = Date.now();
      load().then(
        (value) => left || setFresh({ state: "loaded", value }),
        () => left || setFresh((before) => (before.state === "loaded" ? before : { state: "failed" })),
      );
    };
    const stopWaiting = onceTheVisitorIsHere(() => {
      refresh();
      document.addEventListener("visibilitychange", refresh);
    });
    return () => {
      left = true;
      stopWaiting();
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [load]);

  return fresh;
}
