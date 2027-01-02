---
version: 2.0.0
name: Casper, web
description: >-
  Design language for cashil.dev. Clear, warm and a little playful. It borrows
  the confidence of the Tikkie brand (heavy friendly type, short sentences)
  and sets it in navy and white.
colors:
  white: "#FFFFFF"
  navy: "#0A1D47"
  body: "#142752"
  muted: "#3A4A6D"
  rule: "#CED2DA"
  canvas-dark: "#060F26"
typography:
  display: { fontFamily: Gabarito, fontWeight: 800 }
  body: { fontFamily: Gabarito, fontWeight: 500, fontSize: 18px, lineHeight: 1.6 }
  min-font-size: 12px
content:
  hero-headline-max-words: 15
  hero-lead-max-words: 18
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
| Museo Sans Rounded, weight 900 | Gabarito, weight 800. Friendly and heavy, with its own quirks |
| Deep indigo with teal buttons | Navy and white, his own |
| Sections with big, soft, tilted corners | Big heavy type straight on the page, no boxes, and a navy field that opens the page and one that ends it |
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
- One thing opens: the phone menu. It fills the screen under the header, with the four page names as large as headings and the two settings on one line at the bottom, within thumb's reach. The current page sits on a white tab that comes out of the left edge of the screen, the phone's version of the tab that hangs from the top of the window on a desktop. Every line starts at the page's left margin and ends at its right one. No scrim and no lock on the page: the menu keeps its own scrolling to itself, so the page is where you left it. It holds only what a visitor of this site needs, apart as Material's navigation drawer does with a section header and divider: this site's four pages first, then "Settings": one line with the other language by its own name on the left and the theme a tap switches to on the right, as plain words. No flags, codes, switches or labels; they are the same two buttons as in the desktop header. No link to another site: the blog is a journey of its own, from "Things I work on" on the home page. No other menus, dropdowns, drawers or tabs.
- No gradients, blur, glow or texture. The phone menu comes down from the header like a blind, with the header's line as its lower edge, while the names rise into place and the tab slides out. After a tap on a page the tab first moves to that name, then the menu goes up on the new page. With reduced motion it just appears. Apart from the menu and the project films on the home page two things move, and they move together: the tab in the navigation, and the row of pages. The pages lie side by side in navigation order, like the tabs of an app. Going to a page on the right slides the row to the left, and the tab travels the same way in the same time. On a phone a swipe drags the row one to one, so the next page is on screen from the first pixel. Letting go past 30% of the way, or with a flick, finishes the move; anything less glides back. Nothing ever has to finish first: a finger that lands while the row is still sliding stops it on the spot and can send it either way, and a click on another item turns the row around from where it is. A page you swipe away from and straight back to is where you left it; once the row rests, the other pages start at the top again. At the first and last page the row only gives a little. Both the tab and the row move with transforms alone, so nothing repaints while they move. Under the pointer the edge of a tab peeks out above a page name, and the arrow of the blog link moves 2px. Everything else changes colour or opacity only.
- Two colours carry the site: navy and white. Other colours come only from the pictures of the projects. Nothing else is added for decoration.

### 3. Mark what matters

Someone who reads only the marked words should still get the story.

- On a light page, the marked words turn bold navy. A tint behind words made them harder to read (Casper, December 2026). A heading is already heavy, so its marker never shows.
- At most one marker per paragraph or bullet, and at most eight words long.
- Mark a fact: an employer, a product, a number, a finding. Never an adjective.
- Section headings, the openings and the contact block never carry a marker.
- In the dark theme every marker is bold white.
- Write a marker in the copy as `**words**`. The `Marked` component renders it. The PDF and the web CV sheet show the same text without it.

## Voice

The copy is Casper talking, not a résumé and not a brand.

- First person, written as prose that flows. Join sentences that belong together, and do not start every sentence with "I". A row of short, clipped sentences reads as staccato.
- The opening says who he is in one headline and one sentence. Nothing else competes with it: no line of facts, no second colour in the text and no long story on the home page.
- Character comes from what happened, told plainly. Do not add observations or lessons he did not write himself.
- Plain words. If a sentence could appear on anyone's site, cut it.
- Dutch is written as Dutch, not translated.
- Stay professional. No nicknames for people ("pubers") and no jokes at anyone's expense.
- Do not explain what a recruiter can see. No "one page, in English or Dutch".
- About Tikkie, say only what he said himself: he builds the Tikkie Business portal, from redesigned pages to the backend behind them, helps shape the roadmap, keeps improving how his team works, and trains colleagues in working with AI. Say it with confidence: never call the work small.
- His title is "software engineer" everywhere. The second master's is "a teaching master's" or "made me a (fully) qualified teacher" in English and "lerarenmaster" or "eerstegraads bevoegd docent" in Dutch, never "teaching it"; only the degree's own row uses the official name.
- The contact block has no sentence: the heading, the email address and the two buttons say enough.

## Colour

- **Navy** `#0A1D47`: the header, the phone menu, the field every page opens with, and the field with the contact block and the footer. On white it is the text and the bullets.
- **White** `#FFFFFF`: the page. On navy it is the text, the filled button, the current page in the navigation and the link underlines.
- **Lighter navy** `#22386B`: the second button.
- **Body** `#142752` and **muted** `#3A4A6D`: paragraphs and dates. Both pass WCAG AAA on white.
- **Rule** `#CED2DA`: hairlines.
- In dark mode the page is a darker navy `#060F26` and text is white. The navy fields stay as they are.
- Each of Casper's sites has its own colours. They share the typeface, the menu and the layout (Casper, January 2027).

The CSS variables live in `src/index.css` as RGB channels so Tailwind opacity modifiers work. Tailwind's own palettes are switched off in `tailwind.config.ts`: a colour that is not listed here does not exist.

## Type

- One typeface: Gabarito. Headings at weight 800, sentence case. The title of a page is 36px on phones and 60px from 640px. The home headline is the largest text on the site: about 64px on a phone and up to 131px on a wide screen, with the letters slightly closer together. Section headings are 30px on phones and 36px from 640px so they do not compete with it, and a role, a degree and the thesis are 20px on phones and 24px from 640px.
- Everything else at weight 500. Body copy is 18px: bullets and the thesis. Dates and the line under a role are 16px.
- Nothing under 12px. Monospace is for code only, and the site shows no code.
- Numbers in dates use tabular figures.

## Shape

- Every page opens with a navy field across the whole window, with the title and the buttons on it (`pageTop`).
- Below it, the jobs, the degrees and the projects page's rows lie straight on the page, between hairlines. Only the CV is a sheet.
- No boxes around sections. Type, whitespace and hairlines carry the structure; a box around the hero or the contact block was a way of avoiding that choice (Casper, December 2026). The navy field at the end of the page is no box: it reaches both edges of the window and runs down to the end.
- The sections of a page are 40px apart on phones and 48px from 640px. The home page has more air: 56px on phones and 96px from 1024px.
- Buttons: full pills, 58px high.
- The tab on the current page: straight where it comes out of the edge of the window, round at its other end.
- The CV sheet: 24px corners and the one shadow, `shadow-lift`. Nothing else has either. In the dark theme the shadow is a hairline around it.
- The photo: his head and shoulders without a background, cut off by the line he sits on. No circle, ring or frame. His face stays as it is.
- Lists are divided by 1px hairlines, with one above the first row and one under the last.

These shapes are constants in `src/components/common/links.ts` (`pageStack`, `sheet`, `pageTitle`, `pageLead`, `actionRow`, the two buttons). Use them; do not retype the classes.

## Components

- **Header:** his name, the navigation, the other language by name and one theme icon.
- **Navigation:** four pages, equally wide. The names are set in the heading type, as in the phone menu, straight on the header with no strip behind them. Blog is not one of them: blog.cashil.dev is a site of its own, so it sits behind a hairline with the language and theme switches, with an arrow that says it leaves this site, from 1024px. Below that the other language shows as its code, so both switches fit. The current page sits on a white tab that hangs from the top of the window and slides between names in 220 to 560ms, depending on how far it has to go (not at all with reduced motion). The row of pages takes the same time on the same curve; both are set in `pager.ts`. The tab is a window one name wide onto a white copy of the bar, so each letter turns navy exactly where the tab covers it. Nothing animates on first load. Under 768px the names sit behind the Menu button; see "Keep it simple". The blog and the lessons site have the same bar: a change to one is a change to all three.
- **Hero:** the header and the opening are one navy field, in either theme: the headline in white, one sentence, the two buttons and Casper beside them, small, cut off by the lower edge of the field. "Things I work on" comes right under it.
- **Page header:** the work, education and CV pages open with the title in big type on the navy field. From 1024px the title is on the left and the line or the buttons on the right, so the opening spans the full width.
- **Contact block:** at the end of every page except the CV, the privacy statement and Not found, on the navy field that ends the page, in either theme. The heading, as big as a section heading, then the email address with an underline and the two buttons, on a phone one above the other. Right beside the buttons Casper sits on the hairline above the footer, small on purpose: 144px wide on phones and 192px from 640px. On the home page he already sits in the opening, so there the block has no photo. The block belongs to its page and slides along with it; the footer stays still. A click on the address copies it: a quiet copy icon and "Copy" sit beside it, and after a click they turn into a check and "Copied" and stay that way until the pointer or focus leaves (`CopyEmail.tsx`). No tooltip or pill.
- **Footer:** on the same navy field: the copyright on the left and LinkedIn and GitHub as icons on the right, on every page, so the icons never crowd the contact buttons on a phone.
- **CV page:** the page header with the title and the two download buttons, then the sheet. Nothing else. On paper only the sheet prints. The other pages print as navy text on white, in either theme, without the site around them or the buttons.
- **Not found:** a path outside the navigation gets the page header with one line and a button to the overview, and nothing else.
- **Buttons:** every action row has the same pair. Both stand on navy. The primary is white with navy text, the secondary is the same pill in a lighter navy, never an outline. A press shrinks a button a little and lightens its colour. A call to action is never a text link.
- **Links:** semibold, with a 2px underline: faint navy on white, white in the dark theme, full navy on hover. For links inside the page, not for calls to action.
- **Things I work on:** on the home page, right under the opening. Doubletake (its public repo on GitHub), his blog, olaf-rs (its demo, olaf.cashil.dev) and his computer science lessons. Doubletake stands on the white page with, across the full column, a short film of a bill before and after it can be split, in its own colours, with a soft shadow from the same light as the 3D pictures. On a phone the film stands upright, before above after, so its words are large enough to read. The other three each fill the whole width in the colour of their own site, in either theme, with the 3D picture that opens that site: the Tab key on teal, the snowman's face in the snow, the duck on petrol. The name is set large, with an arrow that moves 4px under the pointer and one line below it; the picture is on the right, Doubletake's film and every picture on a phone under the line. The three pictures are the ones on the sites themselves, seen from the same angle, with room around them: objects of the same size on the same line, and a shadow that ends inside the picture, in bands of the same height. When a site gets another picture, this page gets it too. The snow has its own picture for a phone, a tablet and a laptop, so the face always fits. The whole band is one link, so the keyboard stops once. The film shows its first frame until all of it is in view, then plays from there, so nothing jumps. With reduced motion it shows its last frame. `.github/actions/project-pictures/take.ts` makes it. Under the bands one text link, "All my projects", to the projects page.
- **Projects page:** not in the page bar, which stays four items so it fits a phone, and not in the row of pages: like Not found it stands on its own, with no pill. It is reached from the home page only. The page header, then every project in one hairline list: the name on the left, one line and its text links (the site, the code) on the right. The four from the home page come first and use the same lines. Names and links are in `src/i18n/projects.ts`, the words in the locale files.
- **The short version:** six rows on the home page, newest first, a period and a line each. The current job is set as large as a section title; the others stand beside it, on a phone below it, without lines.
- **Timeline:** roles or degrees separated by hairlines. A role leads with the employer; a degree leads with the degree and has the university under it, as on the CV. The thesis follows the degrees as one more row. A row may end with one text link (the teaching role links to informatica.cashil.dev).
- **Browser title:** every page has its own, in the language of the page, from `meta.ts`.

## Things the site does not do

- Repeat a fact on the same page.
- State years of experience as a number.
- Put a label above a heading or a subtitle under it that restates it.
- Use a middle dot between facts, an arrow on a link inside a text, or a dash in copy.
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
