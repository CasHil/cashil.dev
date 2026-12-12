import { render } from "@testing-library/react";
import App from "../../App";
import { strokeFor, strokeStyle, strokes } from "./highlighter";

test("a phrase always gets the same stroke", () => {
  expect(strokeFor("500 students")).toBe(strokeFor("500 students"));
});

test("the home page shows more than one kind of stroke", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  const { container } = render(<App />);
  const kinds = new Set([...container.querySelectorAll("mark.marker")].map((m) => m.getAttribute("data-stroke")));
  expect(kinds.size).toBeGreaterThanOrEqual(2);
});

test("on indigo, where the words are dark, every stroke covers them top to bottom", () => {
  for (const name of Object.keys(strokes) as (keyof typeof strokes)[]) {
    const band = decodeURIComponent(strokeStyle(name)["--hl-band-ink"]);
    const first = band.match(/points='([^']+)'/)![1].split(" ").map((p) => Number(p.split(",")[1]));
    expect(Math.min(...first), name).toBeLessThanOrEqual(3);
    expect(Math.max(...first), name).toBeGreaterThanOrEqual(37);
  }
});
