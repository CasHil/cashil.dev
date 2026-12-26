import { act, fireEvent, render, screen } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { Link, NavLink, Router, navigate, savedScroll, useLocation, useNavigate } from "./router";

function Where() {
  const { pathname } = useLocation();
  return <p data-testid="where">{pathname}</p>;
}

function Go({ to }: { to: string }) {
  const go = useNavigate();
  return <button onClick={() => go(to)}>go</button>;
}

beforeEach(() => window.history.replaceState(null, "", "/"));

test("navigating pushes the path and every reader sees it", () => {
  render(<Router><Where /><Go to="/cv" /></Router>);
  const before = window.history.length;
  fireEvent.click(screen.getByText("go"));
  expect(screen.getByTestId("where")).toHaveTextContent("/cv");
  expect(window.location.pathname).toBe("/cv");
  expect(window.history.length).toBe(before + 1);
});

test("the page you leave remembers where it was scrolled, the new one starts at the top", async () => {
  vi.stubGlobal("scrollY", 640);
  navigate("/projects");
  expect(savedScroll()).toBe(0);
  const back = new Promise((resolve) => window.addEventListener("popstate", resolve, { once: true }));
  window.history.back();
  await back;
  expect(savedScroll()).toBe(640);
  vi.unstubAllGlobals();
});

test.each([[null], ["640"], [{}], [{ scroll: "640" }]])("history from elsewhere (%j) counts as the top", (state) => {
  window.history.replaceState(state, "", "/");
  expect(savedScroll()).toBe(0);
});

test("navigating to the current path adds no history entry", () => {
  window.history.replaceState(null, "", "/cv");
  const before = window.history.length;
  navigate("/cv");
  expect(window.history.length).toBe(before);
});

test("the back button updates readers", () => {
  render(<Router><Where /></Router>);
  act(() => {
    window.history.pushState(null, "", "/education");
    window.dispatchEvent(new PopStateEvent("popstate"));
  });
  expect(screen.getByTestId("where")).toHaveTextContent("/education");
});

test("the server renders the url it was given", () => {
  expect(renderToString(<Router url="/work-experience"><Where /></Router>)).toContain("/work-experience");
  expect(renderToString(<Where />)).toBe('<p data-testid="where">/</p>');
});

test("a link click stays in the page and runs its own handler", () => {
  const onClick = vi.fn<() => void>();
  render(<Router><Where /><Link to="/education" onClick={onClick}>Education</Link></Router>);
  const link = screen.getByRole("link", { name: "Education" });
  expect(link).toHaveAttribute("href", "/education");
  expect(fireEvent.click(link)).toBe(false);
  expect(onClick).toHaveBeenCalledOnce();
  expect(screen.getByTestId("where")).toHaveTextContent("/education");
});

test.each([
  ["meta", { metaKey: true }],
  ["ctrl", { ctrlKey: true }],
  ["shift", { shiftKey: true }],
  ["alt", { altKey: true }],
  ["middle button", { button: 1 }],
])("a %s click is left to the browser", (_name, init) => {
  render(<Router><Link to="/cv">CV</Link></Router>);
  const allowed = fireEvent.click(screen.getByRole("link", { name: "CV" }), init);
  expect(allowed).toBe(true);
  expect(window.location.pathname).toBe("/");
});

test("a click its own handler cancelled is left alone", () => {
  render(<Router><Link to="/cv" onClick={(event) => event.preventDefault()}>CV</Link></Router>);
  fireEvent.click(screen.getByRole("link", { name: "CV" }));
  expect(window.location.pathname).toBe("/");
});

test("a nav link marks the current page, and only an exact match with end", () => {
  window.history.replaceState(null, "", "/cv/print");
  render(
    <Router>
      <NavLink to="/" end>Home</NavLink>
      <NavLink to="/cv">CV</NavLink>
      <NavLink to="/education">Education</NavLink>
      <NavLink to="/cv/print" end>Print</NavLink>
    </Router>
  );
  expect(screen.getByRole("link", { name: "Home" })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("link", { name: "CV" })).toHaveAttribute("aria-current", "page");
  expect(screen.getByRole("link", { name: "Education" })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("link", { name: "Print" })).toHaveAttribute("aria-current", "page");
});

test("an end nav link is not current below its path", () => {
  window.history.replaceState(null, "", "/cv/print");
  render(<Router><NavLink to="/cv" end>CV</NavLink></Router>);
  expect(screen.getByRole("link", { name: "CV" })).not.toHaveAttribute("aria-current");
});

test("unmounted readers stop listening", () => {
  const removed = vi.spyOn(window, "removeEventListener");
  const { unmount } = render(<Router><Where /></Router>);
  unmount();
  expect(removed).toHaveBeenCalledWith("popstate", expect.any(Function));
  removed.mockRestore();
});
