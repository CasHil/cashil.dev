
import type { TranslationDictionary } from "../../i18n/translations";
import { SITE_URL } from "./links";
import { PAGES } from "./pager";

function meta(selector: string, content: string) {
  document.head.querySelector(selector)?.setAttribute("content", content);
}

export interface Head {
  title: string;
  description: string;
  url: string | null;
}

export function headFor(index: number, t: TranslationDictionary): Head {
  const titles = [t.meta.home, t.meta.work, t.meta.education, t.meta.cv, t.meta.projects, t.meta.howIWork];
  const route = PAGES[index];
  return {
    title: titles[index] ?? t.meta.notFoundTitle,
    description: t.meta.description,
    url: route === undefined ? null : `${SITE_URL}${route}`,
  };
}

export function setHead({ title, description, url }: Head) {
  document.title = title;
  meta('meta[name="description"]', description);
  meta('meta[property="og:title"]', title);
  meta('meta[property="og:description"]', description);

  let canonical = document.head.querySelector('link[rel="canonical"]');
  let robots = document.head.querySelector('meta[name="robots"]');

  if (url) {
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.setAttribute("rel", "canonical");
      document.head.appendChild(canonical);
    }
    canonical.setAttribute("href", url);
    meta('meta[property="og:url"]', url);
    robots?.remove();
    return;
  }

  canonical?.remove();
  if (!robots) {
    robots = document.createElement("meta");
    robots.setAttribute("name", "robots");
    robots.setAttribute("content", "noindex");
    document.head.appendChild(robots);
  }
}
