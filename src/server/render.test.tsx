// @vitest-environment node
// The build writes these pages as HTML (scripts/prerender.mjs), so a crawler
// that runs no JavaScript gets the page's text, title and address.
import fs from "node:fs";
import { render, ROUTES } from "./render";
import { translations } from "../i18n/translations";

const en = translations.en;

test("every page renders its own text and address without a browser", () => {
  const titles = [en.meta.home, en.meta.work, en.meta.education, en.meta.cv];
  ROUTES.forEach((route, at) => {
    const { html, head } = render(route);
    expect(head.title).toBe(titles[at]);
    expect(head.url).toBe(`https://cashil.dev${route}`);
    expect(html).toContain(`data-page="${route}"`);
  });
  expect(render("/education").html).toContain("Delft University of Technology");
});

test("an unknown address renders the 404 page, which search engines should not keep", () => {
  const { html, head } = render("/nope");
  expect(head.url).toBeNull();
  expect(head.title).toBe(en.meta.notFoundTitle);
  expect(html).toContain(en.meta.notFoundHome);
  expect(html).not.toContain("Get in touch");
});

test("the structured data describes one person, linked from the profile page", () => {
  const index = fs.readFileSync("index.html", "utf8");
  const json = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const graph = JSON.parse(json ?? "{}")["@graph"];
  const person = graph.find((node: { "@type": string }) => node["@type"] === "Person");
  const page = graph.find((node: { "@type": string }) => node["@type"] === "ProfilePage");
  expect(page.mainEntity["@id"]).toBe(person["@id"]);
  expect(person.email).toBe("mailto:hello@cashil.dev");
  expect(person.sameAs).toContain("https://github.com/CasHil");
});
