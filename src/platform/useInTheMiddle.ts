import { useEffect, useRef, useState, type RefObject } from "react";

const MIDDLE_OF_THE_SCREEN = "-50% 0% -50% 0%";

function wantsMotion(): boolean {
  return typeof IntersectionObserver !== "undefined" && !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

export function useInTheMiddle<T extends HTMLElement>(): [RefObject<T>, boolean] {
  const element = useRef<T>(null);
  const [inTheMiddle, setInTheMiddle] = useState(false);

  useEffect(() => {
    if (!element.current || !wantsMotion()) return undefined;
    const observer = new IntersectionObserver((entries) => {
      setInTheMiddle(entries.at(-1)?.isIntersecting ?? false);
    }, { rootMargin: MIDDLE_OF_THE_SCREEN });
    observer.observe(element.current);
    return () => {
      observer.disconnect();
    };
  }, []);

  return [element, inTheMiddle];
}
