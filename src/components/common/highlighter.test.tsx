import { render } from "@testing-library/react";
import App from "../../App";
import { onInk, onPaper, strokeFor, strokeStyle, strokes, wordsIn } from "./highlighter";

const names = Object.keys(strokes) as (keyof typeof strokes)[];

test("a phrase always gets the same stroke, drawn the same way", () => {
  expect(strokeFor("500 students")).toBe(strokeFor("500 students"));
  expect(strokeStyle("single", "Bitsized")).toEqual(strokeStyle("single", "Bitsized"));
});

test("two phrases with the same stroke are not drawn identically", () => {
  expect(strokeStyle("single", "Bitsized")["--hl-band"]).not.toBe(strokeStyle("single", "Tikkie Business")["--hl-band"]);
});

test("the home page shows more than one kind of stroke", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  const { container } = render(<App />);
  const kinds = new Set([...container.querySelectorAll("mark.marker")].map((m) => m.getAttribute("data-stroke")));
  expect(kinds.size).toBeGreaterThanOrEqual(2);
});

/** The points of the first pass's outline in one piece, as [x, y] pairs. */
function firstPass(image: string): [number, number][] {
  const svg = decodeURIComponent(image);
  const d = svg.match(new RegExp(`<path fill='${onInk.base}' d='([^']+)'`))![1];
  return d
    .replace(/[MZ]/g, "")
    .split("L")
    .map((pair) => pair.split(" ").map(Number) as [number, number]);
}

test("on indigo, where the words are dark, the first pass covers them from top to bottom", () => {
  for (const name of names) {
    for (const text of ["500 students", "500 leerlingen", "Bitsized", "working with AI"]) {
      const style = strokeStyle(name, text);
      const outsideWords = ([, y]: [number, number]) => y <= wordsIn.top || y >= wordsIn.bottom;
      expect(firstPass(style["--hl-band-ink"]).every(outsideWords), `${name} band`).toBe(true);
      const start = firstPass(style["--hl-start-ink"]).filter(([x]) => x >= wordsIn.start);
      expect(start.every(outsideWords), `${name} start`).toBe(true);
      const end = firstPass(style["--hl-end-ink"]).filter(([x]) => x <= wordsIn.endOnInk);
      expect(end.every(outsideWords), `${name} end`).toBe(true);
    }
  }
});

const luminance = (hex: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

test("the marked words keep AA contrast on every shade of the ink", () => {
  const navy = "#1f1d52";
  for (const ink of [onPaper, onInk]) {
    for (const [shade, colour] of Object.entries(ink)) {
      if (typeof colour !== "string") continue;
      expect(contrast(navy, colour), shade).toBeGreaterThanOrEqual(4.5);
    }
  }
});

test("the krul after the hero headline is decoration: hidden from screen readers, no room in the line", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/");
  const { container } = render(<App />);
  const krul = container.querySelector("h1 [data-krul]")!;
  expect(krul.getAttribute("aria-hidden")).toBe("true");
  expect(krul.textContent).toBe("");
  expect(krul.className).toContain("w-0");
});
