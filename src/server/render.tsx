import { renderToString } from "react-dom/server";
import App from "../App";
import { headFor } from "../components/common/head";
import { ROUTES, routeIndex } from "../components/common/pager";
import { translations } from "../i18n/translations";

export { ROUTES };

export function render(url: string) {
  return {
    html: renderToString(<App url={url} />),
    head: headFor(routeIndex(url), translations.en),
  };
}
