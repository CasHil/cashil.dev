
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

export function describeDownload(request: Context["request"]) {
  const url = new URL(request.url);
  const file = decodeURIComponent(url.pathname.split("/").pop() || "");
  const agent = request.headers.get("user-agent") || "";
  let referrer = "";
  try {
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
    }
  }

  return response;
}
