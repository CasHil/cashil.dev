import { assert } from "vitest";
import { render, screen } from "@testing-library/react";
import App from "../App";
import { degrees, roles, shortVersion, yearsOf } from "./career";
import { enDates } from "./locales/en/dates";
import { nlDates } from "./locales/nl/dates";
import { translations } from "./translations";

test.each([
  ["roles", roles],
  ["degrees", degrees],
] as const)("%s are newest first and never end before they start", (_name, facts) => {
  const starts = facts.map((fact) => fact.start);
  expect(starts).toEqual(starts.toSorted().toReversed());
  const endsBeforeStart = facts.filter((fact) => "end" in fact && fact.end < fact.start);
  expect(endsBeforeStart).toEqual([]);
});

test("the short version derives its years from the facts", () => {
  expect(yearsOf(["tikkie"], enDates)).toBe("Since 2026");
  expect(yearsOf(["lageWaard"], enDates)).toBe("2025");
  expect(yearsOf(["mscComputerScience", "mscEducation"], enDates)).toBe("2021 to 2025");
  expect(yearsOf(["bexter", "netcompany"], nlDates)).toBe("2019 tot 2022");
});

test("each short version row links to the page that has its details", () => {
  const rows = shortVersion(
    [
      { from: ["bexter", "netcompany"], what: "jobs" },
      { from: ["bsc"], what: "degree" },
      { from: ["mscComputerScience", "mscEducation"], what: "masters" },
      { from: ["lageWaard", "bsc"], what: "mixed" },
    ],
    enDates,
  );
  expect(rows.map((row) => row.page)).toEqual(["/work-experience", "/education", "/education", "/education"]);
});

test("clicking a short version row opens its page", async () => {
  window.history.pushState({}, "", "/");
  render(<App />);
  screen.getByRole("link", { name: "Co-founder of Bitsized" }).click();
  expect(await screen.findByRole("heading", { level: 1, name: "Work experience" }, { timeout: 3000 })).toBeInTheDocument();
});

test("both languages show the same dates in their own words", () => {
  const en = translations.en.education.items.map((item) => [item.id, item.startDate, item.endDate]);
  const nl = translations.nl.education.items.map((item) => [item.id, item.startDate, item.endDate]);
  expect(en).toEqual([
    ["mscEducation", "Aug 2024", "Jan 2025"],
    ["mscComputerScience", "Sep 2021", "Jun 2024"],
    ["bsc", "Sep 2018", "Jun 2021"],
  ]);
  expect(nl).toEqual([
    ["mscEducation", "aug 2024", "jan 2025"],
    ["mscComputerScience", "sep 2021", "jun 2024"],
    ["bsc", "sep 2018", "jun 2021"],
  ]);
  expect(translations.en.workExperience.items[0]?.endDate).toBe("now");
  expect(translations.nl.workExperience.items[0]?.endDate).toBe("heden");
});

test("the education page shows the KTH exchange as part of the computer science master's", () => {
  localStorage.setItem("lang", "en");
  window.history.pushState({}, "", "/education");
  render(<App />);
  const master = screen.getByRole("heading", { name: "MSc Computer Science" }).closest("article");
  assert.exists(master);
  expect(master.textContent).toContain("Sep 2021 to Jun 2024");
  expect(master.textContent).toContain("KTH");
  expect(screen.queryByRole("heading", { name: /KTH|exchange/i })).toBeNull();
});

test("the CV lists the thesis under the degree it was written for", () => {
  const withThesis = translations.en.education.items.filter((item) => item.hasThesis);
  expect(withThesis.map((item) => item.id)).toEqual(["mscComputerScience"]);
});

test("no year is typed into the copy, apart from story lines and the date of the privacy statement", () => {
  const storyLines = /^(intro\.story|education\.thesis\.meta|sidebar\.year|privacy\.intro)/;
  const derived = /\.(startDate|endDate|period)$/;
  const hasYear = (text: string, at: string) => !storyLines.test(at) && !derived.test(at) && /\b(19|20)\d{2}\b/.test(text);
  function yearsIn(value: unknown, at: string): string[] {
    if (typeof value === "string") return hasYear(value, at) ? [`${at}: ${value}`] : [];
    if (typeof value !== "object" || value === null) return [];
    return Object.entries(value).flatMap(([key, child]) => yearsIn(child, at ? `${at}.${key}` : key));
  }
  const typed = Object.values(translations).flatMap((t) => yearsIn(t, ""));
  expect(typed, "Put the date in src/i18n/career.ts and derive it").toEqual([]);
});

test.each([
  ["en", /\b(small|minor|simple|just)\b/i],
  ["nl", /\b(kleine?|simpele?|eenvoudige?|gewoon)\b/i],
] as const)("the role at Tikkie Business never makes the work sound small (%s)", (language, belittling) => {
  const tikkie = translations[language].workExperience.items.find((item) => item.id === "tikkie");
  assert(tikkie);
  expect(tikkie.text).not.toMatch(belittling);
});
