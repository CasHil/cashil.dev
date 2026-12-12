---
version: 2.0.0
name: Casper, web
description: >-
  Design language for cashil.dev. Clear, warm and a little playful. It borrows
  the confidence of the Tikkie brand (heavy friendly type, deep indigo, big
  round shapes, short sentences) and keeps Casper's own sunflower.
colors:
  cream: "#FBF7EC"
  indigo: "#1F1D52"
  sunflower: "#F2B705"
  body: "#383664"
  muted: "#5F5D84"
  rule: "#E6DEC9"
  canvas-dark: "#12112B"
typography:
  display: { fontFamily: Bricolage Grotesque, fontWeight: 800 }
  body: { fontFamily: Figtree, fontSize: 18px, lineHeight: 1.6 }
  min-font-size: 12px
content:
  hero-headline-max-words: 15
  hero-facts-max-words: 14
  story-max-paragraphs: 5
  story-max-words: 120
  timeline-max-rows: 6
  timeline-row-max-words: 12
  page-intro-max-words: 24
  role-max-bullets: 3
  bullet-max-words: 20
  thesis-max-words: 45
  markers-per-text: 1
  marker-max-words: 8
  buttons-per-action-row: 1
---

# Design language

How cashil.dev looks and reads, for people and for agents that change it. The limits under `content:` above are enforced by `src/design-language.test.tsx`. If this file and the test disagree, fix the test.

## The brand

Clear, warm and a little playful. A recruiter should know who Casper is in five seconds and remember the site an hour later.

The site nods to Tikkie, where he works, without wearing its uniform.

| Tikkie does | This site does |
| --- | --- |
| Museo Sans Rounded, weight 900 | Bricolage Grotesque, weight 800. Friendly and heavy, with its own quirks |
| Deep indigo with teal buttons | A deeper indigo with sunflower, which was already Casper's colour |
| Sections with big, soft, tilted corners | Indigo panels with 40px corners, and a photo tilted three degrees |
| Pill buttons | Pill buttons and a pill navigation |
| "Ping! Geld binnen." | Short sentences that say one thing, in his voice |

Never use Tikkie's logo, teal, illustrations or typeface. The nod is in the attitude.

## The three rules

### 1. Clarity

Each page answers one question, and the answer is in the first screen.

- Say what the thing is before saying what Casper did with it.
- Facts that people filter on go where they look first: role, city, stack, languages.
- Dates, titles and order agree on every page and in the PDF. The PDF is generated from the site copy for that reason.
- Text is left-aligned and no wider than about 60 characters.
- The navigation is always within reach: a bar at the bottom of a phone screen, a sticky header from 768px.

### 2. Keep it simple

If removing something loses no information, remove it.

- Every text has a word limit, listed above. When copy does not fit, cut the copy. Do not raise the limit.
- A role has at most three bullets. An action row has one filled button.
- Nothing opens. No menus, dropdowns, drawers or tabs.
- No gradients, blur, glow or texture, except inside the two marks made by hand: the marker and the krul imitate ink on paper, so they keep the streaks, rims and pressure of real ink. Two things move, and they move together: the sunflower pill in the navigation, and the row of pages. The pages lie side by side in navigation order, like the tabs of an app. A blog post is not in the row: it opens on its own, and the pill stays on Blog. Going to a page on the right slides the row to the left, and the pill travels the same way in the same time. On a phone a swipe drags the row one to one, so the next page is on screen from the first pixel and the pill sits between the two items. Letting go past 30% of the way, or with a flick, finishes the move; anything less glides back. Nothing ever has to finish first: a finger that lands while the row is still sliding stops it on the spot and can send it either way, and a click on another item turns the row around from where it is. A page you swipe away from and straight back to is where you left it; once the row rests, the other pages start at the top again. At the first and last page the row only gives a little. Both the pill and the row move with transforms alone, so nothing repaints while they move. Everything else changes colour or opacity only.
- Three colours carry the site: cream, indigo and sunflower. Nothing else is added for decoration.

### 3. Mark what matters

Someone who reads only the marked words should still get the story.

- The marker is a chisel-tip highlighter stroke behind the words (`highlighter.ts`): an angled start with a pool of ink, a slightly uneven band, darker rims, and an end that either pauses or runs dry. Each phrase gets one of three strokes (single, double, quick) and its own small irregularities, so a page shows a mix.
- On cream the ink is a pale sunflower, the colour it takes once it soaks into the paper. On an indigo panel the ink is solid sunflower and the marked words turn indigo, so they keep AA contrast (a test checks every shade).
- At most one marker per paragraph or bullet, and at most eight words long.
- Mark a fact: an employer, a product, a number, a finding. Never an adjective.
- On a panel only the hero headline carries a marker. Section headings, the facts line, the line under a page title and the contact block never do.
- In the dark theme the whole page is indigo, so every marker there works as on a panel.
- The krul after the hero headline is a Dutch teacher's approval mark (the goedkeuringskrul), written in one stroke in sunflower. It is decoration: it takes no room in the line and screen readers skip it.
- Write a marker in the copy as `**words**`. The `Marked` component renders it. The PDF and the web CV sheet show the same text without it.

## Voice

The copy is Casper talking, not a résumé and not a brand.

- First person, written as prose that flows. Join sentences that belong together, and do not start every sentence with "I". A row of short, clipped sentences reads as staccato.
- Tell the story in the order that makes someone curious: the school that emailed him, the classroom before that, Tikkie now, and what he is curious about next (agentic engineering and the quality of its output).
- Character comes from what happened, told plainly. Do not add observations or lessons he did not write himself.
- Plain words. If a sentence could appear on anyone's site, cut it.
- Dutch is written as Dutch, not translated.
- Stay professional. No nicknames for people ("pubers") and no jokes at anyone's expense.
- Do not explain what a recruiter can see. No "one page, in English or Dutch".
- About Tikkie, say only that he builds Tikkie Business and trains colleagues in working with AI.
- His title is "software engineer" everywhere. The second master's is "teaching it" in English and "de lerarenopleiding informatica" in Dutch; only the degree's own row uses the official name.
- He is not looking for a job, and the contact block says so in one sentence, without naming his employer.

## Colour

- **Cream** `#FBF7EC`: the page.
- **Indigo** `#1F1D52`: text, the panels, the phone navigation bar.
- **Sunflower** `#F2B705`: the filled button, the current page in the navigation, markers, the krul, link underlines, bullets, the ring around the photo.
- **Track** `#F3EDDD`: the strip the navigation sits on from 768px.
- **Body** `#383664` and **muted** `#5F5D84`: paragraphs and dates. Both pass WCAG AA on cream.
- **Rule** `#E6DEC9`: hairlines.
- In dark mode the page is a darker indigo `#12112B`, the panels are a step lighter, and text is cream.

The CSS variables live in `src/index.css` as RGB channels so Tailwind opacity modifiers work. Tailwind's own palettes are switched off in `tailwind.config.js`: a colour that is not listed here does not exist.

## Type

- Headings: Bricolage Grotesque at weight 800, sentence case. The title of every page is 36px on phones and 60px from 640px, the home headline included. Section headings are 30px on phones and 36px from 640px so they do not compete with it, and a role, a degree and the thesis are 20px on phones and 24px from 640px.
- Everything else: Figtree. Body copy is 18px: bullets, the thesis and the story. The story alone grows to 20px from 640px. Dates and the line under a role are 16px.
- Nothing under 12px. Monospace is for code only, and the site shows no code.
- Numbers in dates use tabular figures.

## Shape

- Panels: 32px corners on phones, 40px from 640px. One padding for all of them: 24px by 32px on phones, 40px from 640px, 48px from 1024px.
- The sections of a page are 40px apart on phones and 48px from 640px, on every page.
- Buttons and navigation items: full pills.
- The CV sheet: 24px corners, a border and a shadow. It is the one card.
- The photo: a rounded square, tilted three degrees, with a sunflower ring. The frame tilts and the photo inside stays level, so it stays sharp. It is the only tilted thing.
- Lists are divided by 1px hairlines, with one above the first row and one under the last.

These shapes are constants in `src/components/common/links.ts` (`panel`, `pageStack`, `pageTitle`, `panelLead`, `actionRow`, the two buttons). Use them; do not retype the classes.

## Components

- **Header:** his name, the navigation, the other language by name and one theme icon.
- **Navigation:** four links, and a fifth, Blog, once there is a published post. The items are equally wide; with five, the labels are a size smaller on phones narrower than 400px and the current page is a sunflower pill, which slides between items in 220 to 560ms, depending on how far it has to go (not at all with reduced motion). The row of pages takes the same time on the same curve; both are set in `pager.ts`. The pill is a window one item wide onto a sunflower copy of the bar, so each letter turns indigo exactly where the pill covers it. Nothing animates on first load. On phones it is a fixed indigo bar on a cream strip at the bottom of the screen. From 768px it sits in the sticky header on a quiet track.
- **Hero panel:** indigo, with the headline, the facts line, the two buttons and the photo.
- **Page panel:** the work, education and CV pages open with the same indigo panel. From 1024px the title is on the left and the line with the two buttons on the right, so the panel is filled from edge to edge.
- **Contact panel:** the same indigo panel at the end of every page except the CV. One sentence on whether he is looking for work, the email address, the two buttons, and LinkedIn and GitHub as icons. A click on the address copies it; a small sunflower pill above it says "Click to copy" on hover and focus and "Copied" for a moment after (`CopyEmail.tsx`).
- **CV page:** the panel with the title and the two download buttons, then the sheet. Nothing else. On paper only the sheet prints. The other pages print as indigo text on white, in either theme, without the site around them or the buttons.
- **Not found:** a path outside the navigation gets the page panel with one line and a button to the overview, then the contact panel.
- **Buttons:** every action row has the same pair, and buttons only ever sit on a panel. The primary is filled: sunflower with indigo text. The secondary is the same pill with a 1px outline and no fill. A call to action is never a text link.
- **Links:** semibold, with a 2px sunflower underline. For links inside the page, not for calls to action.
- **The short version:** six rows on the home page, newest first, a period and a line each.
- **Timeline:** roles or degrees separated by hairlines. A role leads with the employer; a degree leads with the degree and has the university under it, as on the CV. The thesis follows the degrees as one more row. A row may end with one text link (the teaching role links to informatica.cashil.dev).
- **Browser title:** every page has its own, in the language of the page, from `meta.ts`.

## Things the site does not do

- Repeat a fact on the same page.
- State years of experience as a number.
- Put a label above a heading or a subtitle under it that restates it.
- Use a middle dot between facts, an arrow on a link, or a dash in copy.
- Use more than one filled button in a row.
- Invent anything. Sources are Casper's CV, his thesis record and his own notes.

## Agent checklist

1. Read this file and `CONTENT_SPEC.md`.
2. Write the copy in `src/i18n/locales/en` and `nl` together.
3. Count words against the limits. Cut until it fits.
4. Place markers last, one per text at most, on facts.
5. Run `pnpm run check`, then `pnpm run build:cv` if copy changed.
6. Run `pnpm run screenshot` and look at the pages before calling it done.
7. Run the `recruiter-review` skill before merging.

## Blog posts

A post is read, not scanned, so it gets its own layout: one column of about 65 characters in Figtree at 19px, headings in Bricolage, the contents beside the post from 1280px. The site's word limits do not apply to a post body, and the sunflower marker is not used in it. Figures and interactive parts can use the full page width. Everything else still holds: no cards, no gradients, the three colours. How to write one is in `content/blog/README.md`.
