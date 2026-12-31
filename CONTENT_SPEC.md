# Content specification

The reader is a tech recruiter or hiring manager who gives the site under a minute. Each page answers one question and ends with the same way to get in touch.

## Shared rules

- Write in the first person, in plain sentences. Say what the product is, then what Casper built.
- State a fact once. The home page tells the story. The work page lists the roles. The CV page is the one-page document.
- No claim without a source: his CV, his thesis record, or his own notes. No computed years of experience.
- Headings use sentence case in both languages.
- Every page except the CV, the privacy statement and Not found ends with the contact block: email, CV download and a small photo of him, with LinkedIn and GitHub in the footer under it.
- English and Dutch stay in step. Run `pnpm run lint:prose` after any copy change.
- Every text has a word limit and at most one marker. The limits are in `DESIGN.md` and a test enforces them.

## Home (`/`)

Question: who is this, and is he worth a call?

1. Headline: what he builds now and the thread that sets him apart: he taught 500 students (250 at CSG De Lage Waard, 150 at Stanislascollege and 100 at Pieter Groen) and now teaches his colleagues.
2. One line of facts a recruiter filters on: role, city, stack, languages.
3. Two actions: email him, download the CV.
4. Things I work on: Doubletake, the blog, the lessons and olaf-rs, a line each. Every other project is on the projects page.
5. The story in at most five short paragraphs and 120 words, each beat linked to the last by "but" or "so", never "and then": who he is (an engineer who likes explaining things as much as building them, so he also qualified as a teacher), the school that asked him to step in after months without a teacher, so he caught the exam classes up and every student passed computer science, but he missed engineering, so Tikkie; agents changed that job, so he trains colleagues; one line about life outside work. Bitsized is in the short version; the story skips it so a stranger's minute goes to the one thread.
6. The short version: six rows, newest first, a period and a line each.

## Work experience (`/work-experience`)

Question: what did he do, where, and when?

The page header with the title and one line, then one reverse-chronological list. Each role has the employer, the title, the dates, at most three bullets, and the stack where it applies. Teaching is a role in this list, at its real dates. Part-time roles say so.

## Projects (`/projects`)

Question: what has he built himself, and can I try it?

The page header, then every project, the five from the home page first. Each has its name, one line that says what it is (at most 22 words), and links to the live site, the code, or both. Only projects he can show: no private repositories, and nothing confidential from Tikkie.

## Education (`/education`)

Question: what did he study, and is the thesis real?

The page header, then the four programmes, each led by the degree with the university under it. Then the thesis, told once: exact title, what he measured, what he found, and the link to the TU Delft repository record.

## Privacy (`/privacy`)

Question: what happens to my data, and what can I do about it?

A privacy statement in a neutral tone, with what [Article 13 GDPR](https://gdpr-info.eu/art-13-gdpr/) asks for: who is responsible, what is recorded and for how long, cookies, the legal basis, Cloudflare as processor, and the visitor's rights. Change its date with its content. It covers every site under cashil.dev and is linked in small print in the footer. It says the same as `PRIVACY.md`.

## CV (`/cv`)

Question: can I have this as a file?

The page header with the download button and the PDF in the other language, and a web version with the same roles and degrees. `pnpm run build:cv` generates `cv/*.tex` from the site copy and compiles the PDFs. They must stay on one page.
