# Privacy: the stats cashil.dev keeps

The site sets no cookies and stores nothing in the visitor's browser apart from two
preferences the visitor sets (theme and language, in `localStorage`, which never
leaves the browser). The site no longer says so in the footer (removed 8 December 2026
at Casper's request); the stats below still run.

## Page views

Turned on in the Cloudflare dashboard for the Pages project, which adds Cloudflare's
beacon script to every page. It counts page views, also when the page changes inside
the app, and reports the page, the referring site, country, browser, operating
system, device type and load times. It uses no cookies, no local storage and no
fingerprinting, and according to Cloudflare the data is not used for anything else.
See [Cloudflare's description](https://developers.cloudflare.com/web-analytics/about/).

## How I work

`/how-i-work` reads its numbers from GitHub's public API, straight from the visitor's
browser. GitHub then sees the visitor's IP address, as with any request. The request
carries no cookie, no referring page and nothing about the visitor, and the answer isn't
stored. No other page does this.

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
- Under the GDPR, no personal data is kept. Cloudflare sees IP addresses to serve the
  site at all, as any host does.

Don't add anything that would change this: no cookies, no user IDs, no full IPs or
user agents, no third-party trackers. Anything like that needs a consent banner.
