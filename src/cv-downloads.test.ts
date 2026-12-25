import { assert } from "vitest";
import { describeDownload, onRequest } from "../functions/cv/[file].ts";

function request(path: string, headers: Record<string, string> = {}, country?: string, method = "GET") {
  return Object.assign(new Request(`https://cashil.dev${path}`, { headers, method }), country ? { cf: { country } } : {});
}

const assets = { fetch: async () => new Response("%PDF", { status: 200 }) };

test("records only coarse, non-personal facts about a download", () => {
  const d = describeDownload(
    request(
      "/cv/Casper_Hildebrand_CV_NL.pdf",
      {
        referer: "https://www.linkedin.com/in/someone/?trk=abc",
        "user-agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0) Mobile/15E148",
      },
      "NL",
    ),
  );
  expect(d).toEqual({
    file: "Casper_Hildebrand_CV_NL.pdf",
    language: "nl",
    referrer: "www.linkedin.com",
    country: "NL",
    device: "mobile",
    visitor: "person",
  });
});

test("marks direct visits, own-site clicks and bots", () => {
  expect(describeDownload(request("/cv/Casper_Hildebrand_CV.pdf")).referrer).toBe("(direct)");
  expect(
    describeDownload(request("/cv/Casper_Hildebrand_CV.pdf", { referer: "https://cashil.dev/cv" })).referrer,
  ).toBe("(this site)");
  expect(
    describeDownload(request("/cv/Casper_Hildebrand_CV.pdf", { "user-agent": "Googlebot/2.1" })).visitor,
  ).toBe("bot");
});

test.each(["not a url", "about:blank"])("a referrer without a site, such as %s, counts as a direct visit", (referer) => {
  expect(describeDownload(request("/cv/Casper_Hildebrand_CV.pdf", { referer })).referrer).toBe("(direct)");
});

test("a download that says nothing about itself is an English one, on a desktop, from nowhere in particular", () => {
  expect(describeDownload(request("/cv/Casper_Hildebrand_CV.pdf"))).toEqual({
    file: "Casper_Hildebrand_CV.pdf",
    language: "en",
    referrer: "(direct)",
    country: "",
    device: "desktop",
    visitor: "person",
  });
});

test.each([
  { what: "a check without a download", method: "HEAD", status: 200 },
  { what: "a file that isn't there", method: "GET", status: 404 },
])("does not count $what", async ({ method, status }) => {
  const writeDataPoint = vi.fn<() => void>();
  const response = await onRequest({
    request: request("/cv/Casper_Hildebrand_CV.pdf", {}, undefined, method),
    env: { ASSETS: { fetch: async () => new Response(null, { status }) }, STATS: { writeDataPoint } },
  });
  expect(response.status).toBe(status);
  expect(writeDataPoint).not.toHaveBeenCalled();
});

test("counts a download once and still serves the file", async () => {
  const writeDataPoint = vi.fn<(point: { blobs?: string[]; doubles?: number[]; indexes?: string[] }) => void>();
  const response = await onRequest({
    request: request("/cv/Casper_Hildebrand_CV.pdf"),
    env: { ASSETS: assets, STATS: { writeDataPoint } },
  });
  expect(response.status).toBe(200);
  expect(writeDataPoint).toHaveBeenCalledOnce();
  const point = writeDataPoint.mock.lastCall?.[0];
  assert.exists(point);
  expect(point).toEqual({
    indexes: ["cv_download"],
    blobs: ["Casper_Hildebrand_CV.pdf", "en", "(direct)", "", "desktop", "person"],
    doubles: [1],
  });
  expect(JSON.stringify(point)).not.toMatch(/Mozilla|\d+\.\d+\.\d+\.\d+/);
});

test("serves the file when counting is not set up or fails", async () => {
  const ok = await onRequest({ request: request("/cv/Casper_Hildebrand_CV.pdf"), env: { ASSETS: assets } });
  expect(ok.status).toBe(200);
  const broken = {
    writeDataPoint: () => {
      throw new Error("down");
    },
  };
  const still = await onRequest({
    request: request("/cv/Casper_Hildebrand_CV.pdf"),
    env: { ASSETS: assets, STATS: broken },
  });
  expect(still.status).toBe(200);
});
