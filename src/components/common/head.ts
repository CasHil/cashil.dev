// What the browser tab, a bookmark and a search engine see of a page.
// index.html holds the home page's values, so a visitor without JavaScript and
// the first paint are right; from there every route and language sets its own.

import type { TranslationDictionary } from "../../i18n/translations";
import { SITE_URL } from "./links";
import { ROUTES } from "./pager";

function meta(selector: string, content: string) {
  document.head.querySelector(selector)?.setAttribute("content", content);
}

export interface Head {
  title: string;
  description: string;
  /** The address search engines should keep, or null for a page they should not keep. */
  url: string | null;
}

/** The head of the page at ROUTES[index], or of the 404 page when index is -1. */
export function headFor(index: number, t: TranslationDictionary): Head {
  const titles: Record<string, string> = {
    "/": t.meta.home,
    "/work-experience": t.meta.work,
    "/education": t.meta.education,
    "/cv": t.meta.cv,
  };
  return {
    title: index < 0 ? t.meta.notFoundTitle : titles[ROUTES[index]],
    description: t.meta.description,
    url: index < 0 ? null : `${SITE_URL}${ROUTES[index]}`,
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

  // A path that does not exist has no address worth keeping.
  canonical?.remove();
  if (!robots) {
    robots = document.createElement("meta");
    robots.setAttribute("name", "robots");
    robots.setAttribute("content", "noindex");
    document.head.appendChild(robots);
  }
}
