---
name: verify-site
description: Prove a change to cashil.dev works in a real browser and show the evidence. Builds the site and the PDF CVs, drives the pages with Playwright in both languages, both themes and at phone and desktop widths, and reports screenshots. Use after any change to copy, layout, styles, navigation or the CV, before saying it is done.
---

# Verify the site

A green test run says the code does what the tests ask. This says the page looks and works the way a visitor will see it. Report what you saw, with the files, not what you expect.

## Launch

1. `pnpm run check`. It must pass first. It also builds `dist/` and both PDF CVs, and fails if a CV runs onto a second page.
2. `pnpm run screenshot`. It serves `dist/` with `vite preview` on port 5178, writes PNGs to `screenshots/` and stops the server when done.

## Drive

`scripts/screenshot.ts` captures every route on desktop (1280px, light and dark), on a 390px phone, and in Dutch on a 360px phone, plus the header and the phone menu closed and open. If your change touches something it does not capture, add that capture to the script in the same change, so the next agent gets it for free.

What to look at, per feature:

| Feature | Where | Check |
| --- | --- | --- |
| Home story and short version | `/` | Years in the short version agree with the work and education pages |
| Work and education timelines | `/work-experience`, `/education` | Dates, newest first, bullets visible in both themes |
| CV sheet and downloads | `/cv`, `public/cv/*.pdf` | The PDF matches the sheet; one page; open the PDF and look |
| Language | `?lang=nl`, or `localStorage.lang = "nl"` | No English left on Dutch pages, nothing cut off at 360px |
| Theme | the `dark` class on `<html>` | Contrast of muted text and markers |
| Phone navigation | Menu button under 768px | Fills the screen under the header, every page and preference at least 48px tall and on the page's margins, Escape closes it; swipe moves between pages |
| Contact | end of every page except `/cv` and `/privacy` | Email copies on click, buttons at least 44px tall |

To see a PDF: on macOS `sips -s format png public/cv/Casper_Hildebrand_CV.pdf --out cv.png`, then open the PNG.

## Evidence

Name the screenshot files you looked at and what each showed. Read the images yourself before you report. If something looks wrong, fix it and capture again; do not report a page you have not seen.

## Cleanup

`screenshots/`, `cv/` and `public/cv/` are git-ignored. Nothing to clean up, and nothing from them goes in a commit.

## Gotchas

- Tests run with `--no-experimental-webstorage` (set in `vite.config.ts`): Node 26's own `localStorage` hides jsdom's otherwise.
- The pager keeps neighbouring pages in the DOM, so a full-page screenshot can show the wrong page if you capture mid-transition. Wait for the slide to end.
- Tectonic downloads its TeX bundle on first use; the first CV build needs the network.
