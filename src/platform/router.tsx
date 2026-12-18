import { AnchorHTMLAttributes, MouseEvent, ReactNode, createContext, useContext, useSyncExternalStore } from "react";

export type NavigateFunction = (path: string) => void;

const ServerPath = createContext<string | undefined>(undefined);
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("popstate", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("popstate", listener);
  };
}

const browserPath = () => window.location.pathname;

export function navigate(path: string) {
  if (path === browserPath()) return;
  window.history.pushState(null, "", path);
  listeners.forEach((listener) => listener());
}

export function Router({ url, children }: { url?: string | undefined; children: ReactNode }) {
  return <ServerPath.Provider value={url}>{children}</ServerPath.Provider>;
}

export function useLocation() {
  const serverPath = useContext(ServerPath);
  const pathname = useSyncExternalStore(subscribe, browserPath, () => serverPath ?? "/");
  return { pathname: serverPath ?? pathname };
}

export function useNavigate(): NavigateFunction {
  return navigate;
}

const opensElsewhere = (event: MouseEvent<HTMLAnchorElement>) =>
  event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;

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
