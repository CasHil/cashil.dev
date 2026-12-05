// The pager is the row of pages in <main> plus the pill in the navigation.
//
// It is driven from here, straight on the elements, and never through React
// state. That is what lets a finger or a click take hold of the row at any
// moment, also halfway through a slide: there is no render to wait for, and
// nothing restyles the whole document while something moves.
//
// One page is "active": it is in the document flow and sets the height. A page
// can be parked one page width to its left and one to its right. `x` is how
// far the row is from rest, in pixels: at -width the page on the right is
// fully in view. When the row comes to rest on another page, or a finger
// catches it closer to another page, that page becomes the active one and `x`
// shifts by one page width in the same frame, so nothing is seen to move.

import { BLOG_PATH } from "../../blog/meta";
import { posts } from "../../blog/posts";

/** The pages in navigation order. The blog joins once it has a post. */
export const ROUTES = ["/", "/work-experience", "/education", "/cv"];
if (posts.length > 0) ROUTES.push(BLOG_PATH);

/** Where a path sits in the row. "/cv/" and "/CV" are the same page as "/cv". */
export function routeIndex(pathname: string) {
  const path = pathname.toLowerCase().replace(/\/+$/, "") || "/";
  return ROUTES.indexOf(path);
}

const MOVE_MS = 560;
const MIN_MS = 220;
const MOVE_CURVE = "cubic-bezier(0.32, 0.72, 0, 1)";
// How much the row gives at the first and last page, where there is nothing to go to.
const RESIST = 0.18;

const state = {
  active: -1,
  /** The pages parked beside the active one, or -1. */
  left: -1,
  right: -1,
  /** Where the row is going, or where it is when it rests. */
  heading: -1,
  x: 0,
  moving: false,
  /** A finger is dragging the row. */
  dragging: false,
  /** Each page's own scroll position while it is part of a move. */
  scroll: new Map<number, number>(),
  /** The window's scroll position when the parked pages were last put level. */
  levelledAt: 0,
  timer: 0,
  navigate: (_path: string) => {},
};

const row = () => document.querySelector<HTMLElement>("[data-pager-track]");
const pill = () => document.querySelector<HTMLElement>("[data-nav-pill]");
const page = (el: HTMLElement, index: number) =>
  index < 0 ? null : el.querySelector<HTMLElement>(`[data-page="${ROUTES[index]}"]`);

/** The distance from one page to the next: the row plus the gutter between pages. */
function width(el: HTMLElement) {
  const main = el.parentElement;
  const gap = main ? parseFloat(getComputedStyle(main).paddingLeft) * 2 || 0 : 0;
  return Math.max(1, el.offsetWidth + gap);
}

/** Where the row is drawn right now, also in the middle of a transition. */
function drawnX(el: HTMLElement) {
  const transform = getComputedStyle(el).transform;
  if (!transform || transform === "none") return 0;
  const values = transform.slice(transform.indexOf("(") + 1, -1).split(",");
  return parseFloat(values[transform.startsWith("matrix3d") ? 12 : 4]) || 0;
}

/** Scrolls at once, whatever `scroll-behavior` the page has. */
function scrollNow(top: number) {
  try {
    window.scrollTo({ top, behavior: "instant" as ScrollBehavior });
  } catch {
    // Safari before 15.4 does not know "instant".
    const root = document.documentElement;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, top);
    root.style.scrollBehavior = "";
  }
}

const neighbour = (index: number) => (index >= 0 && index < ROUTES.length ? index : -1);

/** The pill's place for a given x: between the active item and the one coming in. */
function pillAt(x: number, w: number) {
  const { active, left, right } = state;
  if (x < 0 && right >= 0) return active + (-x / w) * (right - active);
  if (x > 0 && left >= 0) return active + (x / w) * (left - active);
  return active;
}

function setPill(position: number, ms: number | null) {
  const el = pill();
  if (!el) return;
  if (position < 0) {
    // A path outside the row, like a blog post: the pill shows the item React
    // chose for it, if any.
    el.style.removeProperty("--pos");
    return;
  }
  if (ms === null) el.dataset.dragging = "";
  else {
    delete el.dataset.dragging;
    el.style.setProperty("--move-time", `${ms}ms`);
  }
  el.style.setProperty("--pos", position.toFixed(4));
}

/**
 * Gives every page its slot. A parked page is shifted down by how far the
 * window is scrolled, less its own scroll position, so it shows on screen
 * exactly what it will show once it is the active page.
 */
function place(el: HTMLElement) {
  const y = Math.max(0, window.scrollY);
  state.levelledAt = y;
  ROUTES.forEach((_, index) => {
    const item = page(el, index);
    if (!item) return;
    const slot =
      index === state.active
        ? "active"
        : index === state.left
          ? "left"
          : index === state.right
            ? "right"
            : "off";
    item.dataset.slot = slot;
    if (slot === "active") {
      item.removeAttribute("aria-hidden");
      item.removeAttribute("inert");
      item.style.transform = "";
    } else {
      // Keeps screen readers, the keyboard and find-in-page out of pages off screen.
      item.setAttribute("aria-hidden", "true");
      item.setAttribute("inert", "");
      item.style.transform = `translate(0, ${y - (state.scroll.get(index) ?? 0)}px)`;
    }
  });
}

function draw(el: HTMLElement, x: number, ms: number | null) {
  state.x = x;
  el.style.transition = ms === null ? "none" : `transform ${ms}ms ${MOVE_CURVE}`;
  el.style.transform = x === 0 ? "" : `translate3d(${x.toFixed(1)}px, 0, 0)`;
}

/**
 * Makes the page parked on one side the active one, without anything moving
 * on screen: the row shifts a page width the other way in the same frame, the
 * window takes over the new page's scroll position, and the page that was
 * active is parked showing exactly what it showed.
 */
function swap(el: HTMLElement, side: "left" | "right") {
  const next = state[side];
  if (next < 0) return;
  const w = width(el);
  const before = state.active;
  const scrolled = Math.max(0, window.scrollY);
  // The visitor may have scrolled since the pages were put level.
  const drift = scrolled - state.levelledAt;

  const leaving = page(el, before);
  if (leaving?.contains(document.activeElement)) {
    // What had the focus is about to go inert.
    el.parentElement?.focus({ preventScroll: true });
  }

  state.scroll.set(before, scrolled);
  const own = Math.max(0, (state.scroll.get(next) ?? 0) + drift);
  state.active = next;
  if (side === "right") {
    state.left = before;
    state.right = neighbour(next + 1);
    state.x += w;
  } else {
    state.right = before;
    state.left = neighbour(next - 1);
    state.x -= w;
  }

  // The slots first, because the active page sets how far the window can scroll.
  place(el);
  scrollNow(own);
  place(el);
  draw(el, state.x, null);
}

function stopTimer() {
  window.clearTimeout(state.timer);
}

/** The row has arrived. Everything goes back to its plain resting state. */
function rest() {
  const el = row();
  stopTimer();
  state.moving = false;
  if (!el || !el.isConnected) return;

  const w = width(el);
  if (state.x <= -w / 2) swap(el, "right");
  else if (state.x >= w / 2) swap(el, "left");

  state.heading = state.active;
  state.left = neighbour(state.active - 1);
  state.right = neighbour(state.active + 1);
  // Pages you are not on start at the top the next time you get there.
  state.scroll.clear();
  place(el);
  draw(el, 0, null);
  el.style.willChange = "";
  setPill(state.active, 0);
}

/** Freezes the row where it is drawn, so something else can take over from there. */
function halt(el: HTMLElement) {
  stopTimer();
  const x = drawnX(el);
  state.moving = false;
  draw(el, x, null);
  setPill(pillAt(x, width(el)), null);
}

function glide(el: HTMLElement, to: number) {
  const w = width(el);
  const distance = Math.abs(to - state.x);
  if (distance < 0.5) {
    draw(el, to, null);
    rest();
    return;
  }
  // A short way takes less time, but never so little that it snaps.
  const ms = Math.round(MIN_MS + (MOVE_MS - MIN_MS) * Math.min(1, distance / w));
  state.moving = true;
  el.style.willChange = "transform";
  // The pill is computed for the end of the move while x is still the start.
  setPill(pillAt(to, w), ms);
  draw(el, to, ms);
  stopTimer();
  // transitionend is the normal way out. The timer covers a background tab,
  // reduced motion and anything else that keeps the event from coming.
  state.timer = window.setTimeout(rest, ms + 200);
}

/** Starts the row towards a page, from wherever it is and whatever it was doing. */
function head(el: HTMLElement, to: number) {
  if (state.moving) halt(el);
  // From rest the parked pages are out of sight, and may no longer be level
  // with where the visitor has scrolled to since. Level them before they show.
  else if (state.x === 0) place(el);
  const w = width(el);

  if (to !== state.active && to !== state.left && to !== state.right) {
    // The page is not beside the row yet, so it has to take the place of one
    // that is. That can only happen in the middle of a jump across several
    // items, when a third one is clicked. The page that is least in view
    // gives up its place: if the incoming page is more than half way, the row
    // first becomes that page's row, which changes nothing on screen.
    if (state.x <= -w / 2 && state.right >= 0) swap(el, "right");
    else if (state.x >= w / 2 && state.left >= 0) swap(el, "left");
    if (to !== state.active && to !== state.left && to !== state.right) {
      if (to > state.active) state.right = to;
      else state.left = to;
      state.scroll.delete(to);
      place(el);
    }
  }

  state.heading = to;
  glide(el, to === state.active ? 0 : to === state.right ? -w : w);
}

function onTransitionEnd(event: TransitionEvent) {
  if (event.target === row() && event.propertyName === "transform" && state.moving) rest();
}

/**
 * Called by Body before paint whenever the path or the set of mounted pages
 * changes. The first call, and any call from or to a path outside the
 * navigation, puts the page in place without moving anything.
 */
export function sync(index: number) {
  const el = row();
  if (!el) return;
  el.removeEventListener("transitionend", onTransitionEnd);
  el.addEventListener("transitionend", onTransitionEnd);

  if (state.active < 0 || index < 0 || !page(el, state.active)) {
    stopTimer();
    state.moving = false;
    state.active = state.heading = index;
    state.left = neighbour(index < 0 ? -1 : index - 1);
    state.right = index < 0 ? -1 : neighbour(index + 1);
    state.scroll.clear();
    place(el);
    draw(el, 0, null);
    setPill(index, 0);
    return;
  }

  if (state.dragging) {
    // The finger has the row. Where it ends up is decided when it lifts,
    // and endDrag sets the URL to match.
    return;
  }

  if (index === state.heading) {
    // Nothing new to go to; pages that just mounted still need their slot.
    place(el);
    return;
  }
  head(el, index);
}

/** How Body tells the pager which function changes the URL. */
export function setNavigate(navigate: (path: string) => void) {
  state.navigate = navigate;
}

/** Forgets everything, for when the row leaves the document. */
export function reset() {
  stopTimer();
  state.active = state.heading = state.left = state.right = -1;
  state.x = 0;
  state.moving = false;
  state.dragging = false;
  state.scroll.clear();
}

// What follows is for a finger.

/**
 * A finger touches the page. A moving row stops under it at once, as it would
 * in an app. Returns whether there was something to catch.
 */
export function grab() {
  const el = row();
  if (!el || !state.moving) return false;
  halt(el);
  return true;
}

/** The touch turned out to be a tap or a scroll: the row carries on to where it was going. */
export function letGo() {
  const el = row();
  if (!el || state.moving || state.active < 0) return;
  if (state.x === 0 && state.heading === state.active) return;
  head(el, state.heading);
}

/**
 * The touch turned out to be a sideways drag. The row becomes the row of
 * whichever page is most in view, so there is a page to drag to on both sides.
 * Returns where the drag starts from, or null when there is no row.
 */
export function startDrag() {
  const el = row();
  if (!el || state.active < 0) return null;
  if (state.moving) halt(el);
  const w = width(el);
  if (state.x <= -w / 2) swap(el, "right");
  else if (state.x >= w / 2) swap(el, "left");
  place(el);
  el.style.willChange = "transform";
  state.dragging = true;
  return { x: state.x, width: w };
}

/** The row follows the finger, one to one, and the pill goes with it. */
export function drag(x: number, w: number) {
  const el = row();
  if (!el) return;
  const blocked = (x > 0 && state.left < 0) || (x < 0 && state.right < 0);
  const to = blocked ? x * RESIST : Math.max(-w, Math.min(w, x));
  draw(el, to, null);
  setPill(pillAt(to, w), null);
}

/**
 * The finger lifts. `speed` is in pixels per millisecond, negative to the left.
 * A flick goes the way it was flicked; otherwise the page that is most in view
 * wins, with a little help for the one being dragged in.
 */
export function endDrag(speed: number) {
  const el = row();
  state.dragging = false;
  if (!el || state.active < 0) return;
  const w = width(el);
  const { x, active, left, right } = state;

  let to = active;
  if (Math.abs(speed) > 0.35) {
    if (speed < 0) to = x > 0 ? active : right >= 0 ? right : active;
    else to = x < 0 ? active : left >= 0 ? left : active;
  } else if (x < -w * 0.3 && right >= 0) to = right;
  else if (x > w * 0.3 && left >= 0) to = left;

  head(el, to);
  if (routeIndex(window.location.pathname) !== to) state.navigate(ROUTES[to]);
}
