import { translations } from "./translations";

type Leaf = { path: string; value: unknown };

const SAME_IN_BOTH = new Set([
  ".meta.home",
  ".sidebar.year",
  ".workExperience.items.1.title",
  ".education.thesis.title",
  ".education.items.2.subtitle",
]);
const MIN_WORDS_TO_TRANSLATE = 4;

function leaves(value: unknown, path = ""): Leaf[] {
  if (Array.isArray(value)) return [{ path: `${path}.length`, value: value.length }, ...value.flatMap((v, i) => leaves(v, `${path}.${i}`))];
  if (value !== null && typeof value === "object") return Object.entries(value).flatMap(([k, v]) => leaves(v, `${path}.${k}`));
  return [{ path, value }];
}

const en = leaves(translations.en);
const nl = new Map(leaves(translations.nl).map(({ path, value }) => [path, value]));

const blank = (all: Iterable<[string, unknown]>) => [...all].filter(([, value]) => typeof value === "string" && value.trim() === "").map(([path]) => path);

const words = (text: string) => text.trim().split(/\s+/).length;
const isSentence = (text: string) =>
  !/^https?:/.test(text) && text.split(",").some((part) => words(part) >= MIN_WORDS_TO_TRANSLATE);

describe("English and Dutch say the same things", () => {
  it("have the same entries and list lengths", () => {
    const missing = en.filter(({ path }) => !nl.has(path)).map(({ path }) => path);
    const extra = [...nl.keys()].filter((path) => !en.some((leaf) => leaf.path === path));
    expect({ missing, extra }).toEqual({ missing: [], extra: [] });
  });

  it("have a text for every entry: none is empty", () => {
    expect({ en: blank(en.map(({ path, value }) => [path, value])), nl: blank(nl) }).toEqual({ en: [], nl: [] });
  });

  it("translate every sentence: none is left in English on the Dutch site", () => {
    const untranslated = en
      .filter(({ path, value }) => typeof value === "string" && isSentence(value) && nl.get(path) === value && !SAME_IN_BOTH.has(path))
      .map(({ path }) => path);
    expect(untranslated).toEqual([]);
  });
});
