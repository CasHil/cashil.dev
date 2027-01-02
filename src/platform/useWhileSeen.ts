import { useEffect, useRef, useState, type RefObject } from "react";

const BELOW_THE_HEADER = "-72px 0px 0px 0px";
const WHOLE = 0.9;
const EVERY_TENTH = Array.from({ length: 11 }, (_, tenth) => tenth / 10);

function wantsMotion(): boolean {
  return typeof IntersectionObserver !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

function isWholeInView({ intersectionRatio, intersectionRect, rootBounds }: IntersectionObserverEntry): boolean {
  return intersectionRatio >= WHOLE || (rootBounds != null && intersectionRect.height >= rootBounds.height * WHOLE);
}

export function useWhileSeen<T extends HTMLElement>(): [RefObject<T>, boolean] {
  const element = useRef<T>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    if (!element.current || !wantsMotion()) return undefined;
    const observer = new IntersectionObserver((entries) => {
      const entry = entries.at(-1);
      if (entry) setSeen((before) => entry.isIntersecting && (before || isWholeInView(entry)));
    }, { rootMargin: BELOW_THE_HEADER, threshold: EVERY_TENTH });
    observer.observe(element.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  return [element, seen];
}
