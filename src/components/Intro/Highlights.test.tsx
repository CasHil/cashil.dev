import { existsSync } from "node:fs";
import { render } from "@testing-library/react";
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
  const [blog, lessons] = figureClasses();
  expect(blog).toEqual(
    expect.arrayContaining([
      "bg-[url(/images/highlights/blog-visual.jpg)]",
      "dark:bg-[url(/images/highlights/blog-visual-dark.jpg)]",
      "bg-cover",
      "bg-center",
    ]),
  );
  expect(lessons).toEqual(
    expect.arrayContaining([
      "swap-picture-late",
      "bg-[url(/images/highlights/lessons-visual.jpg)]",
      "dark:bg-[url(/images/highlights/lessons-visual-dark.jpg)]",
    ]),
  );
  expect(blog).not.toContain("swap-picture-late");
});

test("every highlight picture exists in public/", () => {
  const urls = figureClasses()
    .flat()
    .flatMap((name) => /url\((.+)\)/.exec(name)?.slice(1) ?? []);
  expect(urls).toHaveLength(4);
  for (const url of urls) {
    expect(existsSync(`public${url}`)).toBe(true);
  }
});
