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
  project-max-words: 22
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
| Sections with big, soft, tilted corners | Big heavy type straight on the page, no boxes, and a round photo with no frame |
| Pill buttons | Pill buttons and a tab on the current page |
| "Ping! Geld binnen." | Short sentences that say one thing, in his voice |

Never use Tikkie's logo, teal, illustrations or typeface. The nod is in the attitude.

## The three rules

### 1. Clarity

Each page answers one question, and the answer is in the first screen.

- Say what the thing is before saying what Casper did with it.
- Facts that people filter on go where they look first: role, city, stack, languages.
- Dates, titles and order agree on every page and in the PDF. The PDF is generated from the site copy for that reason.
- Text is left-aligned and no wider than about 60 characters.
- The navigation is always within reach: a sticky header at every width. Under 768px it holds the name and a labelled Menu button (Casper chose one phone menu for all his sites, December 2026).

### 2. Keep it simple

If removing something loses no information, remove it.

- Every text has a word limit, listed above. When copy does not fit, cut the copy. Do not raise the limit.
- A role has at most three bullets. An action row has one filled button.
- One thing opens: the phone menu. It fills the screen under the header, with the four page names as large as headings and the two settings at the bottom, within thumb's reach. The current page sits on a sunflower tab that comes out of the left edge of the screen, the phone's version of the tab that hangs from the top of the window on a desktop. Every line starts at the page's left margin and ends at its right one. No scrim and no lock on the page: the menu keeps its own scrolling to itself, so the page is where you left it. It holds only what a visitor of this site needs, apart as Material's navigation drawer does with a section header and divider: this site's four pages first, then "Settings" (language and theme side by side, not as rows of the page list). No link to another site: the blog is a journey of its own, from "Things I work on" on the home page. No other menus, dropdowns, drawers or tabs.
- No gradients, blur, glow or texture. The phone menu comes down from the header like a blind, with the header's line as its lower edge, while the names rise into place and the tab slides out. After a tap on a page the tab first moves to that name, then the menu goes up on the new page. With reduced motion it just appears. Apart from the menu and the drawing on How I work two things move, and they move together: the sunflower tab in the navigation, and the row of pages. The pages lie side by side in navigation order, like the tabs of an app. Going to a page on the right slides the row to the left, and the tab travels the same way in the same time. On a phone a swipe drags the row one to one, so the next page is on screen from the first pixel. Letting go past 30% of the way, or with a flick, finishes the move; anything less glides back. Nothing ever has to finish first: a finger that lands while the row is still sliding stops it on the spot and can send it either way, and a click on another item turns the row around from where it is. A page you swipe away from and straight back to is where you left it; once the row rests, the other pages start at the top again. At the first and last page the row only gives a little. Both the tab and the row move with transforms alone, so nothing repaints while they move. Under the pointer the edge of a tab peeks out above a page name, and the arrow of the blog link moves 2px. Everything else changes colour or opacity only.
- Three colours carry the site: cream, indigo and sunflower. Nothing else is added for decoration.

### 3. Mark what matters

Someone who reads only the marked words should still get the story.

- On cream, the marked words turn bold indigo. A sunflower tint behind words made them harder to read (Casper, December 2026). In a heading, which is already heavy, the marker shows only in the dark theme.
- At most one marker per paragraph or bullet, and at most eight words long.
- Mark a fact: an employer, a product, a number, a finding. Never an adjective.
- Section headings, the facts line, the line under a page title and the contact block never carry a marker. The hero headline carries one.
- In the dark theme the whole page is indigo, so every marker there is sunflower text.
- Write a marker in the copy as `**words**`. The `Marked` component renders it. The PDF and the web CV sheet show the same text without it.

## Voice

The copy is Casper talking, not a résumé and not a brand.

- First person, written as prose that flows. Join sentences that belong together, and do not start every sentence with "I". A row of short, clipped sentences reads as staccato.
- Tell the story as one thread, so a stranger's minute is not wasted: who he is (an engineer who likes explaining things as much as building them, so he also qualified as a teacher), the school that asked him to step in after months without a teacher, so he caught the exam classes up and every student passed computer science, but he missed engineering, so Tikkie; coding agents are changing how software gets built, so he uses them daily and trains colleagues. Describe who he is, not single events: no blog and no talks in the story. Link beats with "but" and "so", never "and then". The headline gives the whole thread in one line; the story shows it.
- Character comes from what happened, told plainly. Do not add observations or lessons he did not write himself.
- Plain words. If a sentence could appear on anyone's site, cut it.
- Dutch is written as Dutch, not translated.
- Stay professional. No nicknames for people ("pubers") and no jokes at anyone's expense.
- Do not explain what a recruiter can see. No "one page, in English or Dutch".
- About Tikkie, say only what he said himself: he builds the Tikkie Business portal, from redesigned pages to the backend behind them, helps shape the roadmap, keeps improving how his team works, and trains colleagues in working with AI. Say it with confidence: never call the work small.
- His title is "software engineer" everywhere. The second master's is "a teaching master's" or "made me a (fully) qualified teacher" in English and "lerarenmaster" or "eerstegraads bevoegd docent" in Dutch, never "teaching it"; only the degree's own row uses the official name.
- The contact block invites the reader to talk, in one warm and confident sentence that also says what they get from it. It never opens with what he isn't looking for, and it leaves job hunting out.

## Colour

- **Cream** `#FBF7EC`: the page.
- **Indigo** `#1F1D52`: text and the phone navigation bar.
- **Sunflower** `#F2B705`: the filled button, the current page in the navigation, bullets, and in the dark theme markers and link underlines.
- **Track** `#F3EDDD`: the strip under the two switches in the phone menu.
- **Body** `#383664` and **muted** `#5F5D84`: paragraphs and dates. Both pass WCAG AA on cream.
- **Rule** `#E6DEC9`: hairlines.
- In dark mode the page is a darker indigo `#12112B` and text is cream.

The CSS variables live in `src/index.css` as RGB channels so Tailwind opacity modifiers work. Tailwind's own palettes are switched off in `tailwind.config.ts`: a colour that is not listed here does not exist.

## Type

- Headings: Bricolage Grotesque at weight 800, sentence case. The title of every page is 36px on phones and 60px from 640px, the home headline included. Section headings are 30px on phones and 36px from 640px so they do not compete with it, and a role, a degree and the thesis are 20px on phones and 24px from 640px.
- Everything else: Figtree. Body copy is 18px: bullets, the thesis and the story. The story alone grows to 20px from 640px. Dates and the line under a role are 16px.
- Nothing under 12px. Monospace is for code only, and the site shows no code.
- Numbers in dates use tabular figures.

## Shape

- No boxes around sections. Type, whitespace and hairlines carry the structure; a box around the hero or the contact block was a way of avoiding that choice (Casper, December 2026).
- The sections of a page are 40px apart on phones and 48px from 640px, on every page.
- Buttons: full pills.
- The tab on the current page: straight where it comes out of the edge of the window, round at its other end.
- The CV sheet: 24px corners, a border and a shadow. It is the one card.
- The photo: a circle, with no ring or frame.
- Lists are divided by 1px hairlines, with one above the first row and one under the last.

These shapes are constants in `src/components/common/links.ts` (`pageStack`, `pageTitle`, `pageLead`, `actionRow`, the two buttons). Use them; do not retype the classes.

## Components

- **Header:** his name, the navigation, the other language by name and one theme icon.
- **Navigation:** four pages, equally wide. The names are set in the heading type, as in the phone menu, straight on the header with no strip behind them. Blog is not one of them: blog.cashil.dev is a site of its own, so it sits behind a hairline with the language and theme switches, with an arrow that says it leaves this site, from 1024px. Below that the other language shows as its code, so both switches fit. The current page sits on a sunflower tab that hangs from the top of the window and slides between names in 220 to 560ms, depending on how far it has to go (not at all with reduced motion). The row of pages takes the same time on the same curve; both are set in `pager.ts`. The tab is a window one name wide onto a sunflower copy of the bar, so each letter turns indigo exactly where the tab covers it. Nothing animates on first load. Under 768px the names sit behind the Menu button; see "Keep it simple". The blog and the lessons site have the same bar: a change to one is a change to all three.
- **Hero:** the headline, the facts line, the two buttons and the photo, straight on the page, with the story right under it. From 1024px the photo is 224px and lines up with the top of the headline.
- **Page header:** the work, education and CV pages open with the title in big type on the page. From 1024px the title is on the left and the line or the buttons on the right, so the opening spans the full width.
- **Contact block:** at the end of every page except the CV, under one hairline. The heading, as big as a page title, and one sentence that invites the reader to talk on the left; on the right the email address with a sunflower underline and the two buttons. After a list that closes with its own hairline (work, education), that line is the only one: never two hairlines in a row. A click on the address copies it: a quiet copy icon and "Copy" sit beside it, and after a click they turn into a check and "Copied" and stay that way until the pointer or focus leaves (`CopyEmail.tsx`). No tooltip or pill.
- **Footer:** the copyright on the left and LinkedIn and GitHub as icons on the right, on every page, so the icons never crowd the contact buttons on a phone.
- **CV page:** the page header with the title and the two download buttons, then the sheet. Nothing else. On paper only the sheet prints. The other pages print as indigo text on white, in either theme, without the site around them or the buttons.
- **Not found:** a path outside the navigation gets the page header with one line and a button to the overview, then the contact block.
- **Buttons:** every action row has the same pair. The primary is filled: sunflower with indigo text. The secondary is the same pill with a 1px outline and no fill. A call to action is never a text link.
- **Links:** semibold, with a 2px underline: faint indigo on cream, sunflower in the dark theme, full indigo on hover. For links inside the page, not for calls to action.
- **Things I work on:** on the home page, after the story. Doubletake (its public repo on GitHub) leads across the full width: its picture on the left, its words on the right, at the same picture size as the rest. Under it his blog, his computer science lessons, Fractal Drawer (fractals.cashil.dev) and olaf-rs (its demo, olaf.cashil.dev), side by side, like the highlights on tikkie.me: two by two from 640px. On a phone all five stack. Each has a picture from the site itself with rounded corners, a heading, one line, and one outline button with an arrow that leaves this site. The picture links where the button does (its border darkens on hover) but stays out of the tab order, so the keyboard stops once. The picture fades from a dark image to the top of a real page at the same scale and back, and the highlights take turns. Fractal Drawer and the olaf-rs demo have no dark theme, so their page picture is the same in both themes. No box around them. Under them one text link, "All my projects", to the projects page.
- **Projects page:** not in the page bar, which stays four items so it fits a phone, and not in the row of pages: like Not found it stands on its own, with no pill. It is reached from the home page only. The page header, then every project in one hairline list: the name on the left, one line and its text links (the site, the code) on the right. The five from the home page come first and use the same lines. Names and links are in `src/i18n/projects.ts`, the words in the locale files.
- **How I work:** not in the page bar, like the projects page, which links to it. One drawing of the software lifecycle as a loop: plan, design, build, test, review, deploy, maintain, and the rules under them. Work that happens side by side is drawn side by side. The sunflower line is one real change; the other lines are muted. From 1280px the drawing fills the width and the change travels through it once, with its real minutes as captions and one button to pause it or play it again. A phase opens under the drawing. Below 1280px the same story runs from top to bottom along one line on the left margin. The line fills up to the point where the visitor reads, side by side work branches off to the right margin, and a phase folds open right under its name. With reduced motion the finished drawing is there at once. The page's styles are in its own `howIWork.css`, which travels with the page, so the shared stylesheet stays small. The numbers under "Right now" come from GitHub's public API, asked by the visitor's browser without a key, so nothing private can appear. They load when the page opens and again when the visitor comes back to it, never on a timer. Outside cashil.dev they wait for the first input.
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
