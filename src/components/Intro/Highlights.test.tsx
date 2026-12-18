import { existsSync } from "node:fs";
import { render, screen } from "@testing-library/react";
import { LanguageProvider } from "../../context/LanguageContext";
import Highlights from "./Highlights";

function figureClasses() {
  const { container, unmount } = render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const classes = Array.from(container.querySelectorAll(".swap-picture")).map((figure) => [...figure.classList]);
  unmount();
  return classes;
}

test("each highlight figure has a cream picture for light and a navy one for dark", () => {
  const [blog, lessons, fractals] = figureClasses();
  expect(blog).toEqual([
    "swap-picture",
    "bg-[url(/images/highlights/blog-visual.webp)]",
    "dark:bg-[url(/images/highlights/blog-visual-dark.webp)]",
    "absolute",
    "inset-0",
    "bg-cover",
    "bg-center",
  ]);
  expect(lessons).toEqual(
    expect.arrayContaining([
      "swap-picture-late",
      "bg-[url(/images/highlights/lessons-visual.webp)]",
      "dark:bg-[url(/images/highlights/lessons-visual-dark.webp)]",
    ]),
  );
  expect(fractals).toEqual(
    expect.arrayContaining(["swap-picture-later", "bg-[url(/images/highlights/fractals-visual.webp)]"]),
  );
});

test("the Fractal Drawer highlight leaves for fractals.cashil.dev, in English", () => {
  localStorage.setItem("lang", "nl");
  render(
    <LanguageProvider>
      <Highlights />
    </LanguageProvider>,
  );
  const link = screen.getByRole("link", { name: /Ontdek de fractals/ });
  expect(link).toHaveAttribute("href", "https://fractals.cashil.dev");
  expect(link).toHaveAttribute("hreflang", "en");
  expect(screen.getByRole("heading", { name: "Fractal Drawer" })).toBeInTheDocument();
  expect([...document.querySelectorAll("img")].map((img) => img.getAttribute("src"))).toEqual([
    "/images/highlights/blog-slide.webp",
    "/images/highlights/lessons-slide.webp",
    "/images/highlights/fractals-slide.webp",
  ]);
  localStorage.removeItem("lang");
});

test("every highlight picture exists in public/", () => {
  const urls = figureClasses()
    .flat()
    .flatMap((name) => /url\((.+)\)/.exec(name)?.slice(1) ?? []);
  expect(urls).toHaveLength(5);
  for (const url of urls) {
    expect(existsSync(`public${url}`)).toBe(true);
  }
});
