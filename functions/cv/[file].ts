// Counts CV downloads without cookies and without personal data.
//
// Cloudflare Pages runs this for every request under /cv/ (the PDFs) and for
// nothing else. It writes one data point to Workers Analytics Engine and then
// serves the file as usual. It stores no IP address, no full user agent and
// nothing that tells one visitor from another. If the STATS binding is missing,
// the file is still served. See PRIVACY.md.

interface AnalyticsEngineDataset {
  writeDataPoint(point: { blobs?: string[]; doubles?: number[]; indexes?: string[] }): void;
}

interface Env {
  ASSETS: { fetch(request: Request): Promise<Response> };
  STATS?: AnalyticsEngineDataset;
}

interface Context {
  request: Request & { cf?: { country?: string } };
  env: Env;
}

const BOT = /bot|crawl|spider|slurp|preview|fetch|curl|wget|python|headless|lighthouse/i;

/** The few coarse facts recorded for one download, in the dataset's column order. */
export function describeDownload(request: Context["request"]) {
  const url = new URL(request.url);
  const file = decodeURIComponent(url.pathname.split("/").pop() || "");
  const agent = request.headers.get("user-agent") || "";
  let referrer = "";
  try {
    // Only the site, never the full address: a path or query can identify someone.
    const host = new URL(request.headers.get("referer") || "").hostname;
    referrer = host === url.hostname ? "(this site)" : host;
  } catch {
    referrer = "";
  }

  return {
    file,
    language: /_NL\.pdf$/i.test(file) ? "nl" : "en",
    referrer: referrer || "(direct)",
    country: request.cf?.country || "",
    device: /Mobi|Android|iPhone|iPad/i.test(agent) ? "mobile" : "desktop",
    visitor: BOT.test(agent) ? "bot" : "person",
  };
}

export async function onRequest({ request, env }: Context): Promise<Response> {
  const response = await env.ASSETS.fetch(request);

  if (request.method === "GET" && response.ok && env.STATS) {
    const d = describeDownload(request);
    try {
      env.STATS.writeDataPoint({
        indexes: ["cv_download"],
        blobs: [d.file, d.language, d.referrer, d.country, d.device, d.visitor],
        doubles: [1],
      });
    } catch {
      // Counting must never break the download.
    }
  }

  return response;
}
