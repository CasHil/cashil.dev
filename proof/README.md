# Criteria clips

Each PR description lists at most three acceptance criteria. CI plays each one in a
headless browser on the PR's preview and posts a short clip of it on the PR, with a
tick or a cross. Casper reviews the clips instead of the diff.

This folder knows nothing about the site: it needs a preview URL, the PR description,
Node with `playwright` and `ffmpeg`. That keeps it ready to move into its own GitHub
Action.

## Writing criteria

Agents write them, from the conversation that asked for the change: what the person
who asked would check once it's merged. One criterion is one behaviour, shown in as
few steps as possible.

They are acceptance tests, and they come first: write them into the PR description
before any code, so Casper can review what "done" means before there is a diff, and
so they fail until the change exists.

```md
## Criteria

1. **The copy button confirms the copy**
   Given /
   - When click "Copy"
   - Then see "Copied"

2. **The Dutch work page reads well on a phone**
   Given /work-experience (phone, nl, dark)
   - Then see "Werkervaring"
```

`Given` (or `Page:`) is a path on the site. Options in brackets: `phone` (390 × 844),
`dark`, `nl` or `en` (default: desktop 1280 × 800, light, English), and `kept`.
`When`, `Then` and `And` in front of a step are optional and only read well.

**A criterion must fail on main.** After recording, CI replays each criterion that
held on production (`casperhildebrand.pages.dev`, built from main). If it holds
there too, it doesn't show this change and fails with "Already holds on main". A
criterion that guards behaviour that must keep working gets `kept` and skips this.

| Step | Does |
| --- | --- |
| `go to "/education"` | opens another page |
| `click "Copy"` | clicks the button, link, field or text that says it |
| `hover "Copy"` | moves the mouse onto it |
| `type "hello" into "Search"` | types into the field with that label |
| `press "Enter"` | presses a key |
| `scroll to "Get in touch"` | scrolls it into view |
| `see "Copied"` | passes when it's on the page, and outlines it in the clip |
| `see picture "blog-visual-dark"` | passes when a visible image or CSS background on the page has that text in its file name, and outlines it; for changes only a picture shows |
| `not see "Copied"` | passes when it isn't |
| `wait 1s` | waits, at most 5s |

A criterion fails when a step can't be done or a `see` doesn't find its text, and a
failing criterion fails the `clips` job.

**No criteria** only when nothing a visitor sees or does changes (tooling, CI): write
one line under the heading, `None: <why>`, and the comment shows that reason. A
missing section, or one without numbered criteria or a `None:` line, fails the job.

**More than three** fails with "looks like two changes, so split the PR". When it
really is one change, add `<!-- proof: allow-more -->` to the description.

Each clip captions the step it plays and ends on a green caption, or a red one with
the reason. Captions are CSS, so `see` and `not see` never match them.

## Running it

The `clips` job in `.github/workflows/ci.yml` runs after the preview deploy, and again
when the description is edited (without rebuilding):

1. `record.ts <preview-url> <body-file> <out-dir> [<main-url>]` plays each criterion with
   Playwright, records a video, trims it to start once the page has loaded and turns
   it into a GIF (12 fps, 720 px wide). It writes `results.json` (`criteria`, `problems`, `none`), the contract with
   whatever shows the clips.
2. `publish.sh <out-dir> <preview-url>` commits the GIFs and `results.json` to the
   orphan branch `proof-clips` under `pr-<n>/<sha>/`, then writes or updates one PR
   comment (`comment.ts`) that shows them by commit URL.

Run it locally against `pnpm exec vite preview`:

```sh
node proof/record.ts http://localhost:4173 body.md /tmp/clips
node --test proof/tests.ts
```

## Not yet

- A before clip from `main`, only for criteria whose behaviour changed.
- One summary comment instead of two (this one and the screenshot proof).

The swipe feed that reads `results.json` from `proof-clips` lives in
[`review/`](../review/README.md).

## Other *.cashil.dev sites

cashil.dev itself uses [Doubletake](https://github.com/CasHil/doubletake) for this.

`.github/workflows/proof.yml` is the same proof as a reusable workflow, for any
site repo: it builds main and the PR, shoots the routes it is given with
`proof/shoot.ts` (desktop light and dark, phone light), writes the before/after
comment with `scripts/proof-page.ts`, deploys the PR to its Cloudflare Pages
project as `pr-<n>` and plays the criteria there against the live site. Its header
shows the caller. Sites in the private home repo don't run it in Actions: they
build on Casper's Mac and post the same proof from there.
