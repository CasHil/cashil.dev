import { useEffect, useLayoutEffect as useClientLayoutEffect, useState } from "react";
import type { NavigateFunction } from "./router";
import { headFor, setHead } from "../components/common/head";
import { reset, setNavigate, sync } from "../components/common/pager";
import type { TranslationDictionary } from "../i18n/translations";

const onServer = typeof window === "undefined";
const useLayoutEffect = onServer ? useEffect : useClientLayoutEffect;

export function useDocumentHead(index: number, t: TranslationDictionary) {
  useEffect(() => {
    setHead(headFor(index, t));
  }, [index, t]);
}

export function useAwakeAfterFirstInput(): boolean {
  const [awake, setAwake] = useState(false);
  useEffect(() => {
    const events = ["pointermove", "pointerdown", "touchstart", "keydown"] as const;
    const wake = () => setAwake(true);
    events.forEach((event) => window.addEventListener(event, wake, { once: true, passive: true }));
    window.history.scrollRestoration = "manual";
    return () => events.forEach((event) => window.removeEventListener(event, wake));
  }, []);
  return awake;
}

export function usePager(index: number, allMounted: boolean, navigate: NavigateFunction) {
  useEffect(() => {
    setNavigate(navigate);
  }, [navigate]);

  useLayoutEffect(() => {
    sync(index);
  }, [index, allMounted]);

  useLayoutEffect(() => reset, []);
}
