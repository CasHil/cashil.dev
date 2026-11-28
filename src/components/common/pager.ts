// The pager is the row of pages in <main> plus the pill in the navigation.
// While something moves, both are driven straight on their own elements with
// transforms. Nothing here re-renders React or restyles the whole document,
// which is what keeps a moving finger at the screen's frame rate.

/** The pages in navigation order. */
export const ROUTES = ["/", "/work-experience", "/education", "/cv"];

/** Where a path sits in the row. "/cv/" and "/CV" are the same page as "/cv". */
export function routeIndex(pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  return ROUTES.indexOf(path);
}

export const MOVE_MS = 560;
export const MOVE_CURVE = "cubic-bezier(0.32, 0.72, 0, 1)";

export const track = () => document.querySelector<HTMLElement>("[data-pager-track]");
const pill = () => document.querySelector<HTMLElement>("[data-nav-pill]");

/** The distance from one page to the next: the track plus the gutter between pages. */
export function pageWidth(el: HTMLElement) {
  // The gutter is the padding of <main> on both sides (--page-gap in index.css).
  const main = el.parentElement;
  const gap = main ? parseFloat(getComputedStyle(main).paddingLeft) * 2 || 0 : 0;
  return el.offsetWidth + gap;
}

/** How far the track is from rest right now, in pixels. */
export function trackOffset(el: HTMLElement) {
  const transform = getComputedStyle(el).transform;
  if (!transform || transform === "none") return 0;
  const values = transform.slice(transform.indexOf("(") + 1, -1).split(",");
  return parseFloat(values[transform.startsWith("matrix3d") ? 12 : 4]) || 0;
}

/**
 * Puts every page that is not the current one at the height the visitor has
 * scrolled to, so it comes in at the top of the screen. That is also exactly
 * where it sits once it is the current page and the scroll is back at zero.
 */
export function levelPages(el: HTMLElement) {
  // Never negative: iOS reports a negative scroll while the page rubber-bands.
  const y = Math.max(0, window.scrollY);
  el.querySelectorAll<HTMLElement>("[data-page]").forEach((page) => {
    page.style.transform = page.dataset.slot === "active" ? "" : `translate(0, ${y}px)`;
  });
}

/** The pill follows the finger: 1 is one whole item to the right, -1 to the left. */
export function dragPill(progress: number) {
  const el = pill();
  if (!el) return;
  el.dataset.dragging = "";
  el.style.setProperty("--swipe", progress.toFixed(4));
}

/** Hands the pill back to its transition, which then takes `ms` to arrive. */
export function releasePill(ms: number) {
  const el = pill();
  if (!el) return;
  delete el.dataset.dragging;
  el.style.removeProperty("--swipe");
  el.style.setProperty("--move-time", `${ms}ms`);
}
