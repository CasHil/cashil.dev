// Renders one page to HTML for scripts/prerender.mjs. Built with `vite build --ssr`.
import { renderToString } from "react-dom/server";
import App from "../App";
import { headFor } from "../components/common/head";
import { ROUTES, routeIndex } from "../components/common/pager";
import { translations } from "../i18n/translations";

export { ROUTES };

/** The English page at `url` (a path, or any unknown path for the 404 page) and its head. */
export function render(url: string) {
  return {
    html: renderToString(<App url={url} />),
    head: headFor(routeIndex(url), translations.en),
  };
}
