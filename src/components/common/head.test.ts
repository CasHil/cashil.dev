import { translations } from "../../i18n/translations";
import { headFor } from "./head";

const t = translations.en;

test.each([
  [0, t.meta.home, "https://cashil.dev/"],
  [1, t.meta.work, "https://cashil.dev/work-experience"],
  [2, t.meta.education, "https://cashil.dev/education"],
  [3, t.meta.cv, "https://cashil.dev/cv"],
  [4, t.meta.projects, "https://cashil.dev/projects"],
  [5, t.meta.howIWork, "https://cashil.dev/how-i-work"],
])("page %i has its own title and canonical URL", (index, title, url) => {
  expect(headFor(index, t)).toEqual({ title, description: t.meta.description, url });
});

test("an unknown page is titled not found and has no canonical URL", () => {
  expect(headFor(-1, t)).toEqual({ title: t.meta.notFoundTitle, description: t.meta.description, url: null });
});
