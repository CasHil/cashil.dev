import { renderToString } from "react-dom/server";
import App from "../App";
import { headFor } from "../components/common/head";
import { PAGES, pageIndex } from "../components/common/pager";
import { translations } from "../i18n/translations";

export { PAGES as ROUTES };

export function render(url: string) {
  return {
    html: renderToString(<App url={url} />),
    head: headFor(pageIndex(url), translations.en),
  };
}
