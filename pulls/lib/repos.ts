export interface Repo {
  public: boolean;
  checks: (files: string[]) => string[];
  site?: string;
  pagesProject?: string;
  filmed: (files: string[]) => boolean;
  internal: RegExp[];
  compared: RegExp[];
  text: RegExp[];
  harmless: RegExp[];
  onlineLater?: RegExp[];
}

const always = (...names: string[]) => (): string[] => names;
const on = (pattern: RegExp) => (files: string[]): boolean => files.some((file) => pattern.test(file));

const NOTES = /^(AGENTS|CLAUDE|REVIEW|README|DESIGN|CONTENT_SPEC)\.md$/;
const HIDDEN = /^\./;
const TESTS = /(^|\/)(tests?|lint)\/|\.test\.\w+$/;
const LINT_TESTS = /^lint\/(test\/|README\.md$)/;
const PACKAGES = /^(package\.json|package-lock\.json|pnpm-lock\.yaml)$/;
const DOUBLETAKE_DOCS = /^docs\/(?!deploy\.ts$)/;
const DOUBLETAKE_NOT_FILMED = /^(README\.md$|action\/|demo\/|review\/app\/|docs\/deploy\.ts$)/;
const DOUBLETAKE_ONLINE_LATER = /^(action|demo|docs|review\/app)\//;
const OLAF_ENGINE = /^(rust\/(?![^/]+\.md$)|src\/|targets\/wasm\/)/;
const OLAF_DEMO = /^(targets\/wasm|rust\/wasm(-next|-inspector)?)\//;

function filmsItsDocs(files: string[]): boolean {
  const shipped = files.filter((file) => !TESTS.test(file));
  return shipped.some((file) => DOUBLETAKE_DOCS.test(file)) && !shipped.some((file) => DOUBLETAKE_NOT_FILMED.test(file));
}

export const REPOS: Partial<Record<string, Repo>> = {
  'CasHil/cashil.dev': {
    public: true,
    checks: always('check', 'doubletake'),
    site: 'https://casperhildebrand.pages.dev',
    pagesProject: 'casperhildebrand',
    filmed: () => true,
    internal: [/^(?!src\/|public\/|functions\/|index\.html$|wrangler\.json$|(vite|tailwind|postcss)\.config\.ts$|package\.json$|pnpm-lock\.yaml$|scripts\/(build-cv|generate-cv-tex|load-translations|prerender|site-data)\.ts$)/, /^src\/.*\.test\.tsx?$/],
    compared: [/^src\/(?!components\/layout\/|index\.css$)/, /^scripts\//, PACKAGES],
    text: [],
    harmless: [/^(stryker\.config|knip)\.json$/, /^scripts\/(mutate-changed|screenshot)\./, /^LICENSE$/],
  },
  'CasHil/blog': {
    public: true,
    checks: always('checks', 'proof / doubletake'),
    site: 'https://blog-dz9.pages.dev',
    pagesProject: 'blog',
    filmed: () => true,
    internal: [NOTES, HIDDEN, TESTS],
    compared: [/^scripts\/[^.]+\.ts$/, /^posts\/.*\.ts$/, /^posts\/[^/]+\/proof\/(README\.md|results\.json)$/, /^tsconfig\.json$/, PACKAGES],
    text: [],
    harmless: [LINT_TESTS],
  },
  'CasHil/informatica': {
    public: true,
    checks: always('checks', 'proof / doubletake'),
    site: 'https://informatica-3jf.pages.dev',
    pagesProject: 'informatica',
    filmed: () => true,
    internal: [NOTES, HIDDEN, TESTS, /^(briefs|feitencheck|helderheid)\//, /^scripts\/(.+\.py|vis-test(-regels)?\.\w+)$/],
    compared: [/^scripts\/(?!vis)[^/]+\.(mjs|ts)$/, PACKAGES],
    text: [],
    harmless: [LINT_TESTS],
  },
  'CasHil/olaf-rs': {
    public: true,
    checks: (files) => ['no-new-js', ...(on(OLAF_ENGINE)(files) ? ['check'] : [])],
    filmed: on(OLAF_DEMO),
    internal: [/^(?!README\.md$|rust\/(olaf|cli)\/README\.md$|targets\/wasm\/|rust\/wasm)/],
    compared: [OLAF_DEMO],
    text: [/^(README|rust\/(olaf|cli)\/README)\.md$/],
    harmless: [],
  },
  'CasHil/doubletake': {
    public: true,
    checks: always('check', 'verify / verdict'),
    filmed: filmsItsDocs,
    internal: [/^(?!README\.md$|docs\/|review\/app\/|action\/|demo\/)/, TESTS],
    compared: [],
    onlineLater: [DOUBLETAKE_ONLINE_LATER],
    text: [/^README\.md$/],
    harmless: [/^knip\.json$/, /\.test\.\w+$/],
  },
  'CasHil/home': {
    public: false,
    checks: always('checks'),
    filmed: () => false,
    internal: [/^(?!tooling\/projects\/)/, /^tooling\/projects\/xir-lineage\//, /^tooling\/projects\/(.*\/)?(AGENTS|README|DESIGN)\.md$/],
    compared: [],
    text: [],
    harmless: [/^tooling\/global-rules\/enforcement\.md$/, /\/__pycache__\//],
  },
};
