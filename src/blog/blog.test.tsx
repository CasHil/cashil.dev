import { render, screen, waitFor } from "@testing-library/react";
import App from "../App";
import { ROUTES } from "../components/common/pager";

// One published post, in both languages, with a body that loads like a real one.
vi.mock("./posts", () => {
  const post = {
    slug: "first-post",
    date: "2026-12-10",
    draft: false,
    en: { title: "First post", summary: "What the first post is about.", date: "2026-12-10" },
    nl: { title: "Eerste post", summary: "Waar de eerste post over gaat.", date: "2026-12-10" },
  };
  return {
    posts: [post],
    postAt: (pathname: string) =>
      pathname.replace(/\/+$/, "") === "/blog/first-post" ? post : undefined,
    loadPost: async () => () => (
      <>
        <h2 id="one">One</h2>
        <p>Body text.</p>
        <h2 id="two">Two</h2>
      </>
    ),
  };
});

beforeEach(() => {
  localStorage.setItem("lang", "en");
});

test("the blog joins the navigation, last, once it has a post", () => {
  expect(ROUTES[ROUTES.length - 1]).toBe("/blog");
  window.history.pushState({}, "", "/");
  const { container } = render(<App />);
  const links = [...container.querySelectorAll("header nav a")].map((a) => a.textContent);
  expect(links).toEqual(["Overview", "Work", "Education", "CV", "Blog"]);
});

test("the blog lists its posts and links to each one", () => {
  window.history.pushState({}, "", "/blog");
  render(<App />);
  expect(screen.getByRole("heading", { level: 1, name: "Blog" })).toBeInTheDocument();
  expect(screen.getByRole("link", { name: "First post" })).toHaveAttribute("href", "/blog/first-post");
});

test("a post has its own title and address, a body and contents built from its headings", async () => {
  document.head.innerHTML =
    '<meta name="description" content="" /><link rel="canonical" href="https://cashil.dev/" />';
  window.history.pushState({}, "", "/blog/first-post");
  render(<App />);
  expect(document.title).toBe("First post");
  expect(document.head.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
    "https://cashil.dev/blog/first-post"
  );
  expect(await screen.findByText("Body text.")).toBeInTheDocument();
  await waitFor(() =>
    expect(screen.getByRole("navigation", { name: "On this page" })).toBeInTheDocument()
  );
  expect(screen.getByRole("link", { name: "One" })).toHaveAttribute("href", "#one");
});

test("a post in Dutch shows the Dutch version", () => {
  localStorage.setItem("lang", "nl");
  window.history.pushState({}, "", "/blog/first-post");
  render(<App />);
  expect(screen.getByRole("heading", { level: 1, name: "Eerste post" })).toBeInTheDocument();
});

test("an unknown post is a page that does not exist", () => {
  window.history.pushState({}, "", "/blog/no-such-post");
  render(<App />);
  expect(screen.getByRole("heading", { level: 1, name: "Page not found" })).toBeInTheDocument();
});
