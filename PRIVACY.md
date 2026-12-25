# Privacy: the stats cashil.dev keeps

The stats set no cookies. Two things do end up in the visitor's browser: Cloudflare's
security cookie (below) and two preferences the visitor sets (theme and language, in
`localStorage`, which never leaves the browser). Visitors read this in the privacy statement at `/privacy`, linked
in the footer. Change that page (`src/i18n/locales/{en,nl}/privacy.ts`) with this file.

## Cloudflare's security cookie

Cloudflare's bot check ([JavaScript detections](https://developers.cloudflare.com/cloudflare-challenges/challenge-types/javascript-detections/))
runs a script on the page and stores the outcome in a cookie, `cf_clearance`. Checked in a
browser on blog.cashil.dev on 25 December 2026: it was the only cookie, set for a year.

## Page views

Turned on in the Cloudflare dashboard for cashil.dev and every site under it, which adds
Cloudflare's beacon script to every page. Visitors from Europe count since 25 December 2026. It counts page views, also when the page changes inside
the app, and reports the page, the referring site, country, browser, operating
system, device type and load times. It uses no cookies, no local storage and no
fingerprinting, and according to Cloudflare the data is not used for anything else.
Cloudflare removes the IP address before it stores anything
([how it works](https://blog.cloudflare.com/the-rum-diaries-enabling-web-analytics-by-default))
and shows the data for six months ([FAQ](https://developers.cloudflare.com/web-analytics/faq/)).

## CV downloads

`functions/cv/[file].ts` runs for each request under `/cv/` and writes one data point
to Workers Analytics Engine (dataset `cashil_dev`, binding `STATS` in `wrangler.json`):

| Column | Value |
|---|---|
| index1 | `cv_download` |
| blob1 | file name |
| blob2 | `en` or `nl` |
| blob3 | referring site (host name only), `(this site)` or `(direct)` |
| blob4 | two-letter country code from Cloudflare |
| blob5 | `mobile` or `desktop` |
| blob6 | `bot` or `person`, from a rough user-agent check |

No IP address, no full user agent, no full referring address and no identifier is
stored, so a count can't be traced back to a person. Analytics Engine keeps data
for three months. Run `pnpm run stats` to see the counts (it needs
`CLOUDFLARE_ACCOUNT_ID` and a `CLOUDFLARE_STATS_TOKEN` with "Account Analytics: Read").

## No consent banner needed

- The download counter runs on the server and reads nothing from the visitor's
  device, so the cookie rule (article 11.7a of the Dutch Telecommunicatiewet, from
  the ePrivacy Directive) does not apply to it.
- The Web Analytics beacon does run in the browser. Dutch law exempts analytics with
  little or no impact on privacy, used only to improve the site and kept in aggregate.
  This setup stores nothing on the device and keeps no personal data, so it falls
  well inside that exemption. Sources, checked 2026-12-06:
  [ICTRecht cookie factsheet](https://www.ictrecht.nl/hubfs/Kennisdocumenten/Factsheets/Factsheet%20-%20Cookies.pdf),
  [Rijksoverheid: mag een website ongevraagd cookies plaatsen?](https://www.rijksoverheid.nl/onderwerpen/telecommunicatie/vraag-en-antwoord/mag-een-website-ongevraagd-cookies-plaatsen).
- The security cookie isn't used to follow anyone. Visitors still have to be told about
  cookies that need no consent, which is what `/privacy` is for. Checked 2026-12-25:
  [Ondernemersplein: gebruik van cookies](https://ondernemersplein.overheid.nl/wetten-en-regels/gebruik-van-cookies-op-uw-website/).
- Under the GDPR, no personal data is kept. Cloudflare sees IP addresses to serve the
  site at all, as any host does.

Don't add anything that would change this: no cookies of our own, no user IDs, no full IPs or
user agents, no third-party trackers. Anything like that needs a consent banner.
