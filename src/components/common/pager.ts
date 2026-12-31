import { savedScroll } from "../../platform/router";

export const ROUTES = ["/", "/work-experience", "/education", "/cv"];

export const PAGES = [...ROUTES, "/projects", "/privacy"];

const normal = (pathname: string) => pathname.toLowerCase().replace(/\/+$/, "") || "/";

export function routeIndex(pathname: string) {
  return ROUTES.indexOf(normal(pathname));
}

export function pageIndex(pathname: string) {
  return PAGES.indexOf(normal(pathname));
}

const CONTACT_PAGES = ["/", "/work-experience", "/education", "/projects"];

export function endsWithContact(address: string | undefined) {
  return address !== undefined && CONTACT_PAGES.includes(address);
}

const MOVE_MS = 560;
const MIN_MS = 220;
const MOVE_CURVE = "cubic-bezier(0.32, 0.72, 0, 1)";
const RESIST = 0.18;

const state = {
  opened: false,
  active: -1,
  left: -1,
  right: -1,
  heading: -1,
  x: 0,
  moving: false,
  dragging: false,
  scroll: new Map<number, number>(),
  levelledAt: 0,
  timer: 0,
  navigate: (_path: string) => {},
};

const row = () => document.querySelector<HTMLElement>("[data-pager-track]");
const pill = () => document.querySelector<HTMLElement>("[data-nav-pill]");
const page = (el: HTMLElement, index: number) =>
  index < 0 ? null : el.querySelector<HTMLElement>(`[data-page="${ROUTES[index]}"]`);

function width(el: HTMLElement) {
  const main = el.parentElement;
  const gap = main ? parseFloat(getComputedStyle(main).paddingLeft) * 2 || 0 : 0;
  return Math.max(1, el.offsetWidth + gap);
}

function drawnX(el: HTMLElement) {
  const transform = getComputedStyle(el).transform;
  if (!transform || transform === "none") return 0;
  const values = transform.split(",").map(parseFloat);
  return values[transform.startsWith("matrix3d") ? 12 : 4] || 0;
}

function scrollNow(top: number) {
  try {
    window.scrollTo({ top, behavior: "instant" });
  } catch {
    const root = document.documentElement;
    root.style.scrollBehavior = "auto";
    window.scrollTo(0, top);
    root.style.scrollBehavior = "";
  }
}

const neighbour = (index: number) => (index >= 0 && index < ROUTES.length ? index : -1);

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
    el.style.removeProperty("--pos");
    return;
  }
  if (ms === null) el.dataset["dragging"] = "";
  else {
    delete el.dataset["dragging"];
    el.style.setProperty("--move-time", `${ms}ms`);
  }
  el.style.setProperty("--pos", position.toFixed(4));
}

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
    item.dataset["slot"] = slot;
    if (slot === "active") {
      item.removeAttribute("aria-hidden");
      item.removeAttribute("inert");
      item.style.transform = "";
    } else {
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

function swap(el: HTMLElement, side: "left" | "right") {
  const next = state[side];
  if (next < 0) return;
  const w = width(el);
  const before = state.active;
  const scrolled = Math.max(0, window.scrollY);
  const drift = scrolled - state.levelledAt;

  const leaving = page(el, before);
  if (leaving?.contains(document.activeElement)) {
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

  place(el);
  scrollNow(own);
  place(el);
  draw(el, state.x, null);
}

function swapPastHalf(el: HTMLElement, w: number) {
  if (state.x <= -w / 2) swap(el, "right");
  else if (state.x >= w / 2) swap(el, "left");
}

function stopTimer() {
  window.clearTimeout(state.timer);
}

function rest() {
  const el = row();
  stopTimer();
  state.moving = false;
  if (!el || !el.isConnected) return;

  const w = width(el);
  swapPastHalf(el, w);

  state.heading = state.active;
  state.left = neighbour(state.active - 1);
  state.right = neighbour(state.active + 1);
  state.scroll.clear();
  place(el);
  draw(el, 0, null);
  el.style.willChange = "";
  setPill(state.active, 0);
}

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
  const ms = Math.round(MIN_MS + (MOVE_MS - MIN_MS) * Math.min(1, distance / w));
  state.moving = true;
  el.style.willChange = "transform";
  setPill(pillAt(to, w), ms);
  draw(el, to, ms);
  stopTimer();
  state.timer = window.setTimeout(rest, ms + 200);
}

function inReach(index: number) {
  return [state.active, state.left, state.right].includes(index);
}

function putBeside(el: HTMLElement, index: number) {
  // Stryker disable next-line EqualityOperator: a page beside the active one is never the active one itself
  if (index > state.active) state.right = index;
  else state.left = index;
  state.scroll.delete(index);
  place(el);
}

function restingX(index: number, w: number) {
  if (index === state.active) return 0;
  return index === state.right ? -w : w;
}

function head(el: HTMLElement, to: number) {
  if (state.moving) halt(el);
  else if (state.x === 0) place(el);
  const w = width(el);

  if (!inReach(to)) swapPastHalf(el, w);
  if (!inReach(to)) putBeside(el, to);

  state.heading = to;
  glide(el, restingX(to, w));
}

function onTransitionEnd(event: TransitionEvent) {
  if (event.target === row() && event.propertyName === "transform" && state.moving) rest();
}

function open(el: HTMLElement, index: number) {
  const fromAnotherPage = state.opened && index !== state.active;
  stopTimer();
  state.opened = true;
  state.moving = false;
  state.active = state.heading = index;
  state.left = neighbour(index - 1);
  state.right = index < 0 ? -1 : neighbour(index + 1);
  state.scroll.clear();
  place(el);
  if (fromAnotherPage) {
    scrollNow(savedScroll());
    place(el);
  }
  draw(el, 0, null);
  setPill(index, 0);
}

export function sync(index: number) {
  const el = row();
  if (!el) return;
  el.removeEventListener("transitionend", onTransitionEnd);
  el.addEventListener("transitionend", onTransitionEnd);

  if (state.active < 0 || index < 0 || !page(el, state.active)) {
    open(el, index);
    return;
  }

  if (state.dragging) {
    return;
  }

  if (index === state.heading) {
    place(el);
    return;
  }
  head(el, index);
}

export function setNavigate(navigate: (path: string) => void) {
  state.navigate = navigate;
}

export function reset() {
  stopTimer();
  state.opened = false;
  state.active = state.heading = state.left = state.right = -1;
  state.x = 0;
  state.moving = false;
  state.dragging = false;
  state.scroll.clear();
}


export function grab() {
  const el = row();
  if (!el || !state.moving) return false;
  halt(el);
  return true;
}

export function letGo() {
  const el = row();
  if (!el || state.moving || state.active < 0) return;
  if (state.x === 0 && state.heading === state.active) return;
  head(el, state.heading);
}

export function startDrag() {
  const el = row();
  if (!el || state.active < 0) return null;
  if (state.moving) halt(el);
  const w = width(el);
  swapPastHalf(el, w);
  place(el);
  el.style.willChange = "transform";
  state.dragging = true;
  return { x: state.x, width: w };
}

export function drag(x: number, w: number) {
  const el = row();
  if (!el) return;
  const blocked = (x > 0 && state.left < 0) || (x < 0 && state.right < 0);
  const to = blocked ? x * RESIST : Math.max(-w, Math.min(w, x));
  draw(el, to, null);
  setPill(pillAt(to, w), null);
}

function hasPage(index: number) {
  return index >= 0;
}

function flickTarget(speed: number) {
  const { x, active, left, right } = state;
  const next = Math.sign(speed) === -1 ? right : left;
  const turnedBack = speed * x < 0;
  return turnedBack || !hasPage(next) ? active : next;
}

function dragTarget(w: number) {
  const { x, active, left, right } = state;
  if (x < -w * 0.3 && hasPage(right)) return right;
  if (x > w * 0.3 && hasPage(left)) return left;
  return active;
}

export function endDrag(speed: number) {
  const el = row();
  state.dragging = false;
  if (!el || state.active < 0) return;
  const to = Math.abs(speed) > 0.35 ? flickTarget(speed) : dragTarget(width(el));

  head(el, to);
  const path = ROUTES[to];
  // Stryker disable next-line ConditionalExpression: to is always a page index here, so path is never undefined
  if (path !== undefined && routeIndex(window.location.pathname) !== to) state.navigate(path);
}
