# Portfolio critique knowledge base and anti-slop codex

This directory archives, categorizes, and synthesizes all comprehensive reviews, ruthless audits, and subagent critiques conducted on Casper Hildebrand's portfolio website (`cashil.dev` / `cashil.github.io`) between **October 25 and November 1, 2026**.

Its purpose is to serve as a **permanent institutional memory** for AI subagents, human reviewers, and developers, preventing future agents from "starting from scratch" or re-introducing common AI slop patterns.

---

## Table of contents

1. [Numbered Critique Archive Index](#1-numbered-critique-archive-index)
2. [The Taxonomy of AI Slop: 8 Core Anti-Patterns](#2-the-taxonomy-of-ai-slop-8-core-anti-patterns)
3. [The Anti-Slop Prevention Checklist (Pre-Flight Audit)](#3-the-anti-slop-prevention-checklist-pre-flight-audit)
4. [Casper's Authentic Profile & Ground Truth](#4-caspers-authentic-profile--ground-truth)
5. [Design & Technical Guardrails](#5-design--technical-guardrails)

---

## 1. Numbered critique archive index

Every major audit round is documented in a self-contained, numbered markdown file in this directory:

| Document | Theme / Focus | Core Problems Solved |
|---|---|---|
| [**`00-typography-and-visual-hierarchy.md`**](./00-typography-and-visual-hierarchy.md) | Typography & Type Stacks | Three-font stack collision (Instrument Sans vs Segoe UI vs JetBrains Mono), alternating font sandwiches in cards, monospace fetish on non-code UI, and illegible `<12px` micro-labels. |
| [**`01-resume-jargon-and-hallucinated-hobbies.md`**](./01-resume-jargon-and-hallucinated-hobbies.md) | Copy Quality & Factual Grounding | Quadruple redundancy in the first 300px, "Production Systems" category filler, zero-signal subtitles, and AI-hallucinated hobbies ("Synthesizers & Audio"). |
| [**`02-information-architecture-and-cognitive-overload.md`**](./02-information-architecture-and-cognitive-overload.md) | Information Architecture & Recruiter UX | Duplicate `/about` route trap, resume hoarding (dumping 11 roles on page), inverted chronological sections, mobile PDF iframe crashes, and semantic heading collisions. |
| [**`03-anti-ai-portfolio-theater-and-modularization.md`**](./03-anti-ai-portfolio-theater-and-modularization.md) | Anti-AI Purge & Architecture | Pulsing green dots (`animate-ping`), fake terminal chrome with `setTimeout()` mock test runners, interactive tab gimmicks hiding 1 sentence, and monolithic 1,167-line code files. |
| [**`04-vibecoding-and-spatial-coherence.md`**](./04-vibecoding-and-spatial-coherence.md) | Visual Polish & Card Elevation | "Vibecoded" decorative SVG conduits and orbital rings, borderless "dissolving cards" on desktop, padding drift, and canvas contrast tuning. |
| [**`05-mobile-native-ux-and-touch-patterns.md`**](./05-mobile-native-ux-and-touch-patterns.md) | Mobile Ergonomics & A11y | Desktop-ported top hamburger menu vs thumb-zone bottom navigation bar, mobile-native CV preview, micro touch targets (`<44px`), and horizontal scroll leakage. |
| [**`06-no-ai-slop-copy-and-positioning-audit.md`**](./06-no-ai-slop-copy-and-positioning-audit.md) | /no-ai-slop & Candidate Positioning | Harvest traineeship puffery ("elite engineering fellowship"), unearned senior claims ("mentoring mid-level engineers"), thesis telemetry fixation obscuring software engineering, hiding the CS teaching superpower, and corporate throat-clearing jargon. |
| [**`07-showmanship-featured-engineering-and-pruning-audit.md`**](./07-showmanship-featured-engineering-and-pruning-audit.md) | Engineering Showmanship & Pruning | Over-correction into a sterile corporate morgue, 768px desktop void, static pseudo-architectural boxification in "Featured Engineering", sextuple redundancy, live Web Worker sandbox execution, and native Web Crypto HMAC verification showmanship. |
| [**`08-twenty-ways-to-unslop-ai-designs.md`**](./08-twenty-ways-to-unslop-ai-designs.md) | 20 Ways to Unslop AI Designs | Systematic enforcement of the 20 anti-slop rules: filler badge elimination, redundant label removal, unitalicized text, strict monospace boundaries, design system tokens, showing actual products, prominent CTAs, consistent icons, R_inner = R_outer - P concentricity, WCAG AA text contrast, headline wrapping, tabular nums, loading states, and useful feedback animation. |

---

## 2. The taxonomy of AI slop: 8 core anti-patterns

Through successive rounds of subagent critiques, eight distinct archetypes of "AI Slop" repeatedly manifested in code, styling, and copy. Future agents must understand these patterns to actively prevent them:

```
                                  ┌──────────────────────────┐
                                  │   THE TAXONOMY OF SLOP   │
                                  └─────────────┬────────────┘
         ┌──────────────────────────────┬───────┴──────────────────────┬──────────────────────────────┐
         ▼                              ▼                              ▼                              ▼
 ┌───────────────┐              ┌───────────────┐              ┌───────────────┐              ┌───────────────┐
 │  THE RESUME   │              │   THE FAKE    │              │ THE MONOSPACE │              │   PORTFOLIO   │
 │   INFLATOR    │              │ METRIC LEDGER │              │    FETISH     │              │    THEATER    │
 └───────────────┘              └───────────────┘              └───────────────┘              └───────────────┘
         │                              │                              │                              │
         ▼                              ▼                              ▼                              ▼
 ┌───────────────┐              ┌───────────────┐              ┌───────────────┐              ┌───────────────┐
 │  VIBECODING   │              │   COGNITIVE   │              │  THE BURIED   │              │   THROAT-     │
 │      MUD      │              │ OPTIMIZATION  │              │  SUPERPOWER   │              │   CLEARING    │
 └───────────────┘              └───────────────┘              └───────────────┘              └───────────────┘
```

### 1. The resume inflator (puffery and unearned authority)
- The Symptom: Converting normal early-career experiences into grandiose executive achievements. For example, framing a standard Dutch Young Talent consultancy traineeship at Harvest as an *"elite engineering fellowship"*, or claiming an early-career developer is *"mentoring mid-level engineers"* and guaranteeing *"zero ambiguous edge cases"*.
- The Engineering Damage: Technical recruiters and CTOs spot this instantly. It raises immediate credibility doubts and invites grilling on unearned claims during technical screens.
- The Antidote: Strict factual honesty. Highlight ownership of concrete services, API contract design, automated testing rigor, and systems resilience.

### 2. The fake metric ledger (telemetry distraction)
- The Symptom: Dedicating 80–100 lines of screen space to giant statistical counters (`174,988 learners`, `14 course runs`) and dense statistical methodology badges (`K-Means Clustering`, `Logistic Regression`).
- The Engineering Damage: Confuses the candidate's core identity. Recruiters wonder if Casper is applying for an EdTech data scientist position or a production software engineer role.
- The Antidote: Consolidate academic research into a prestigious, single-card thesis publication with an external link to the university repository. Keep the site's center of gravity on production software systems.

### 3. The monospace fetish (simulated developer energy)
- The Symptom: Slapping `font-mono` on everything (language switchers, navigation links, job titles, and subtitles) in the belief that monospaced text makes a site look "developer-grade".
- The Engineering Damage: Destroys typography hierarchy and reading rhythm (the "Font Sandwich"). Makes professional job titles look like Unix terminal daemons or compiler errors.
- The Antidote: Use proportional sans (`Instrument Sans`) for all editorial text, titles, subtitles, and navigation. Reserve monospace strictly for literal code tokens, shell commands, file paths, and stack chips.

### 4. The portfolio theater (stage magic)
- The Symptom: Adding fake macOS terminal chrome (red/yellow/green dots) running `setTimeout()` mock test runners that print fake pass/fail logs, or adding pulsing green dots (`animate-ping`) to simulate "live online" status.
- The Engineering Damage: Insults the intelligence of visiting senior engineers. Any developer opening DevTools sees simulated stage magic rather than authentic engineering capability.
- The Antidote: Present real architecture diagrams, typed interface contracts, and explanations of real technical trade-offs.

### 5. The vibecoding mud (superficial aesthetics and missing surfaces)
- The Symptom: Adding wavy decorative SVG bezier curves (`FlowRibbonConduit`) or concentric spinning radar rings (`SandboxCrucible`) that convey zero meaning. Simultaneously stripping card borders and shadows on desktop screens (`sm:border-none sm:shadow-none sm:bg-transparent`).
- The Engineering Damage: Content dissolves into unanchored text floating over distracting background noise.
- The Antidote: Remove decorative curves. Give every card physical surface presence with crisp borders and drop shadows (`bg-white dark:bg-zinc-900 border border-zinc-200/90 dark:border-white/10 shadow-sm hover:shadow-md rounded-2xl`).

### 6. The cognitive optimization metaphor (pseudo-intellectual pursuits)
- The Symptom: Describing standard human hobbies (playing electric bass guitar or chess) through pseudo-intellectual engineering metaphors (e.g., *"neurological acoustic calibration"* or *"algorithmic pattern recognition training"*).
- The Engineering Damage: Sounds cringe, pretentious, and robotic. Makes the candidate seem like an LLM roleplaying as a human.
- The Antidote: Speak like a normal human being: *"Outside of work, I play electric bass guitar and play chess."*

### 7. The buried real superpower (misaligned positioning)
- The Symptom: Hiding rare, high-value differentiators (like Casper's double Master's in Science Education and teaching 200+ high school students in CS) in collapsed drawers, while prominently featuring generic web development coursework.
- The Engineering Damage: In senior engineering, pedagogical ability (didactics, clear documentation, mentorship, and high-signal PR reviews) is a massive force multiplier. Hiding it leaves Casper competing solely on generic framework familiarity.
- The Antidote: Elevate teaching to a marquee Engineering Ethos pillar on the homepage and a core section of the Work Experience page.

### 8. The corporate brochure throat-clearer (vocabulary slop)
- The Symptom: Over-indexing on corporate marketing buzzwords: *"seamless"*, *"pivotal"*, *"spearheaded"*, *"orchestrated"*, *"testament"*, *"beacon"*, *"crucible"*, *"force multiplier"*.
- The Engineering Damage: Empty puffery that communicates no real technical mechanics.
- The Antidote: Active, concrete engineering verbs: *designed*, *built*, *benchmarked*, *refactored*, *verified*, *deployed*. Enforce automated scanning via `pnpm run lint:copy`.

---

## 3. The anti-slop prevention checklist (pre-flight audit)

Before any future subagent or developer commits copy, UI, or architectural changes to this repository, run through this **20-point Pre-Flight Checklist**:

```markdown
- [ ] 1. Delete Filler Badges: Are all gratuitous tags, status pills, and decorative chips stripped?
- [ ] 2. Drop Redundant Labels: Are redundant field prefixes ("Stack:", "Role:", "Date:") removed?
- [ ] 3. Unitalicize Random Words: Are random words unitalicized; italics used only for formal citations?
- [ ] 4. Typographic Discipline (Mono Only Where Needed): Is font-mono strictly limited to code, syntax, paths, and chips?
- [ ] 5. Use a Design System: Are colors, radii, and spacing aligned strictly with CSS variables and Tailwind tokens?
- [ ] 6. Show the Actual Product: Are features grounded in real, verifiable code contracts and interactive UI?
- [ ] 7. Enlarge the Main Feature: Is the primary headline and flagship work (Tikkie Business) visually commanding?
- [ ] 8. Group with Spacing: Is visual grouping achieved through purposeful whitespace rather than noisy divider lines?
- [ ] 9. Make Headlines Specific: Are headlines concrete, factual engineering statements rather than vague marketing jargon?
- [ ] 10. Emphasize the CTA: Do primary actions have high contrast, clear padding, arrow indicators, and active states?
- [ ] 11. Add an Accent Colour: Is the --brand accent color (forest sage) applied cohesively for focus, active nav, and highlights?
- [ ] 12. Keep Icons Consistent: Are icons uniform in stroke weight (1.8px), bounding box (24x24), and style?
- [ ] 13. Remove Embellishments: Are decorative background gradients, orbital rings, and pulsing green dots absent?
- [ ] 14. Inner Radius = Outer - Padding: Does every nested child adhere to R_inner = max(0, R_outer - Padding)?
- [ ] 15. Improve Text Contrast: Does all text pass WCAG AA contrast (>= 4.5:1 for normal text, >= 3:1 for large)?
- [ ] 16. Wrap Headlines Properly: Are headings wrapped with text-wrap: balance and paragraphs with text-wrap: pretty?
- [ ] 17. Align by Eye, Not Pixels: Are inline icons, arrows, and tags optically balanced with text cap-height?
- [ ] 18. Use Tabular Numbers: Do all counters, metrics, dates, and elapsed times use tabular-nums?
- [ ] 19. Add Loading States: Are smooth loading/skeleton indicators provided for asynchronous/PDF view states?
- [ ] 20. Animate Useful Feedback: Are animations strictly restricted to responsive tactile feedback (active press, pill transition)?
```

---

## 4. Casper's profile and ground truth

When writing copy or presenting Casper, adhere strictly to these verified facts:

The site copy in `src/i18n/locales/` is the source. This list is a summary of it, confirmed by Casper in November 2026. If the two disagree, the copy wins and this list is fixed.

- Now: software engineer at **Tikkie Business (ABN AMRO)** since March 2026, through the Harvest talent programme, which he joined in February 2026. About Tikkie the site says only that he builds Tikkie Business and trains colleagues in working with AI.
- Availability: not looking for a job, open to a conversation. The site only makes the invitation.
- July 2025 to February 2026: went travelling. The home story says only that; nothing personal about these months goes on the site.
- Computer science teacher at **CSG De Lage Waard**, February to July 2025, 200 students.
- Co-founder of **Bitsized**, January 2023 to February 2025: a web platform where secondary-school students wrote and ran code in the browser. Vue.js on Meteor.
- **Netcompany**, September 2021 to June 2022, two days a week. His titles were software analyst and software consultant; the work was mostly development, with some client meetings. PostgreSQL and Docker.
- **Bexter**, September 2019 to May 2021, two days a week, software developer. Docker.
- **Muziekweb**, 2020: an internship that was the Software Project course at the end of the second year of his bachelor's. Real, and not on the site.
- Education, all at TU Delft: BSc Computer Science and Engineering (2018 to 2021), MSc Computer Science and MSc Science Education and Communication (both 2021 to January 2025), with an exchange semester at KTH. The thesis is "Debugging the Divide" (2024).
- Skills he confirmed: Python during his studies; PostgreSQL at Tikkie and Netcompany; Docker at Bexter, Netcompany and Tikkie; GitHub Actions, Jest and AWS at Tikkie. He never worked with Express and never used MySQL at work, so neither is on the CV.
- Outside work: bass guitar, chess and travelling.

---

## 5. Design and technical guardrails

- Runtime & Architecture: React 18, TypeScript, Vite, Tailwind CSS. Modularized i18n dictionaries under `src/i18n/locales/{en,nl}/`.
- CV LaTeX: `cv/Casper_Hildebrand_CV.tex` and `cv/Casper_Hildebrand_CV_NL.tex` must always compile to **strictly 1 page** via `pnpm run build:cv`.
- Card Tokens:
  * Light mode: `bg-white border border-zinc-200/90 shadow-sm hover:shadow-md rounded-2xl`
  * Dark mode: `dark:bg-zinc-900 dark:border-white/10 dark:shadow-sm dark:hover:shadow-md rounded-2xl`
- Shell Commands: Windows PowerShell environment. Use `;` or sequential commands; **never use `&&`**.
- Automated Verification:
  ```powershell
  pnpm run lint:copy    # Copy linting against AI buzzwords
  pnpm exec tsc         # TypeScript typecheck
  pnpm test run         # Vitest unit test suite
  pnpm run build:cv     # LaTeX 1-page CV compilation
  ```
