import { type AnchorHTMLAttributes, type MouseEvent, type ReactNode, createContext, useContext, useSyncExternalStore } from "react";

export type NavigateFunction = (path: string) => void;

const ServerPath = createContext<string | undefined>(undefined);

function subscribe(listener: () => void) {
  window.addEventListener("popstate", listener);
  return () => window.removeEventListener("popstate", listener);
}

function browserPath() {
  return window.location.pathname;
}

function serverPathWithoutUrl() {
  return "/";
}

export function savedScroll(): number {
  const state: unknown = window.history.state;
  const holdsScroll = typeof state === "object" && state !== null && "scroll" in state;
  return holdsScroll && typeof state.scroll === "number" ? state.scroll : 0;
}

export function navigate(path: string) {
  if (path === browserPath()) return;
  window.history.replaceState({ scroll: window.scrollY }, "");
  window.history.pushState(null, document.title, path);
  window.dispatchEvent(new PopStateEvent("popstate"));
}

export function Router({ url, children }: { url?: string | undefined; children: ReactNode }) {
  return <ServerPath.Provider value={url}>{children}</ServerPath.Provider>;
}

export function useLocation() {
  const serverPath = useContext(ServerPath);
  const pathname = useSyncExternalStore(subscribe, browserPath, serverPathWithoutUrl);
  return { pathname: serverPath ?? pathname };
}

export function useNavigate(): NavigateFunction {
  return navigate;
}

function opensElsewhere(event: MouseEvent<HTMLAnchorElement>) {
  return event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
}

type LinkProps = Omit<AnchorHTMLAttributes<HTMLAnchorElement>, "href"> & { to: string };

export function Link({ to, onClick, children, ...rest }: LinkProps) {
  return (
    <a
      {...rest}
      href={to}
      onClick={(event) => {
        onClick?.(event);
        if (opensElsewhere(event)) return;
        event.preventDefault();
        navigate(to);
      }}
    >
      {children}
    </a>
  );
}

export function NavLink({ to, end = false, ...rest }: LinkProps & { end?: boolean }) {
  const { pathname } = useLocation();
  const active = pathname === to || (!end && pathname.startsWith(`${to}/`));
  return <Link {...rest} to={to} aria-current={active ? "page" : undefined} />;
}
