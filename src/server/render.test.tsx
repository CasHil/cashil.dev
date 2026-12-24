// @vitest-environment node
import fs from "node:fs";
import { assert } from "vitest";
import { z } from "zod";
import { render, ROUTES } from "./render";
import { translations } from "../i18n/translations";

const en = translations.en;

const structuredData = z.object({
  "@graph": z.array(
    z.object({
      "@type": z.string(),
      "@id": z.string(),
      mainEntity: z.object({ "@id": z.string() }).optional(),
      email: z.string().optional(),
      sameAs: z.array(z.string()).optional(),
    }),
  ),
});

test("every page renders its own text and address without a browser", () => {
  const titles = [en.meta.home, en.meta.work, en.meta.education, en.meta.cv, en.meta.projects, en.meta.howIWork];
  const lone: Record<string, string> = { "/projects": en.projects.intro, "/how-i-work": en.howIWork.intro };
  ROUTES.forEach((route, at) => {
    const { html, head } = render(route);
    expect(head.title).toBe(titles[at]);
    expect(head.url).toBe(`https://cashil.dev${route}`);
    expect(html).toContain(lone[route] ?? `data-page="${route}"`);
  });
  expect(render("/education").html).toContain("Delft University of Technology");
  expect(render("/education").html).toContain('data-page="/education" data-slot="active"');
});

test("an unknown address renders the 404 page, which search engines should not keep", () => {
  const { html, head } = render("/nope");
  expect(head.url).toBeNull();
  expect(head.title).toBe(en.meta.notFoundTitle);
  expect(html).toContain("or the page has moved.");
  expect(html).toContain(en.meta.notFoundHome);
  expect(html).not.toContain("Get in touch");
});

test("the structured data describes one person, linked from the profile page", () => {
  const index = fs.readFileSync("index.html", "utf8");
  const json = index.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  const { "@graph": graph } = structuredData.parse(JSON.parse(json ?? "{}"));
  const person = graph.find((node) => node["@type"] === "Person");
  const page = graph.find((node) => node["@type"] === "ProfilePage");
  assert.exists(person);
  assert.exists(page);
  expect(page.mainEntity?.["@id"]).toBe(person["@id"]);
  expect(person.email).toBe("mailto:hello@cashil.dev");
  expect(person.sameAs).toContain("https://github.com/CasHil");
});
