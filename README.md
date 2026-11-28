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

The project is configured for Cloudflare Pages:
- Direct Git Integration: In the Cloudflare Dashboard, connect this repository to Cloudflare Pages with build command `pnpm run build` and output directory `dist`.
- Wrangler CLI: Deploy locally using `pnpm run deploy` (or `pnpm exec wrangler pages deploy dist`).
- GitHub Actions: Configured via `.github/workflows/deploy-pages.yml` using `cloudflare/wrangler-action`.
