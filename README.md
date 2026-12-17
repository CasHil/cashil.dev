# cashil.dev

My personal site, deployed on [Cloudflare Pages](https://pages.cloudflare.com/). React, TypeScript, Vite and Tailwind.

- `DESIGN.md`: how the site looks and reads, with the limits a test enforces.
- `CONTENT_SPEC.md`: what each page is for.
- `AGENTS.md`: the rules for agents that change it.
- `src/i18n/locales/`: all copy, in English and Dutch. The CV PDFs are generated from it.

## Getting started

### Installation

```bash
pnpm install
```

### Local development

```bash
pnpm start
```

Runs the Vite dev server locally.

### Production build

```bash
pnpm run build
```

Compiles TypeScript and bundles the static site into the `dist/` directory.

### Checks

```bash
pnpm run check
```

Lints the copy, type-checks and runs the tests.

### CV

```bash
pnpm run build:cv
```

Writes `cv/*.tex` from the site copy and compiles the two PDFs in `public/cv/`. They must stay on one page.

### Deployment

CI (`.github/workflows/ci.yml`) runs `pnpm run check` on every push and pull request, and deploys `main` to Cloudflare Pages with `wrangler pages deploy`. To deploy by hand: `pnpm run deploy`.
