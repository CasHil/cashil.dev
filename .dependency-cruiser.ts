import type { IConfiguration } from "dependency-cruiser";

const TESTS = "\\.test\\.tsx?$";
const PAGES = "src/components/(Cv|Education|Intro|NotFound|WorkExperience)/";

export default {
  forbidden: [
    {
      name: "no-circular",
      severity: "error",
      comment:
        "WHY: a cycle means neither module can change or be tested alone. FIX: move what both need into a third module that imports neither.",
      from: {},
      to: { circular: true },
    },
    {
      name: "no-orphans",
      severity: "error",
      comment:
        "WHY: a file nothing imports is dead code an agent will still read and copy. FIX: import it where it belongs, or delete it.",
      from: {
        orphan: true,
        pathNot: [
          "\\.d\\.ts$",
          "\\.test\\.tsx?$",
          "^src/setupTests\\.ts$",
          "^src/index\\.tsx$",
          "^src/server/render\\.tsx$",
          "^functions/",
          "^scripts/",
          "^proof/",
          "^lint/",
          "\\.config\\.(js|ts|cjs|mjs)$",
          "^\\.dependency-cruiser\\.ts$",
        ],
      },
      to: {},
    },
    {
      name: "copy-is-words-only",
      severity: "error",
      comment:
        "WHY: src/i18n holds facts and copy only, so both languages and the PDF CV can read it without React. FIX: keep rendering in a component and pass the words in.",
      from: { path: "^src/i18n/", pathNot: TESTS },
      to: { pathNot: ["^src/i18n/", "^node_modules/"] },
    },
    {
      name: "shared-does-not-know-pages",
      severity: "error",
      comment:
        "WHY: common, layout, Timeline, context and platform are used by every page; importing a page from them couples every page to it. FIX: pass what you need in as props, or move it into the shared folder.",
      from: { path: "^src/(components/(common|layout|Timeline)|context|platform)/" },
      to: { path: PAGES },
    },
    {
      name: "pages-do-not-import-pages",
      severity: "error",
      comment:
        "WHY: one page reaching into another makes both change together; only Body, the shell, puts pages together. FIX: move the shared part to src/components/common/.",
      from: { path: PAGES },
      to: { path: PAGES, pathNot: "^src/components/$1/" },
    },
    {
      name: "site-does-not-import-tooling",
      severity: "error",
      comment:
        "WHY: scripts/, proof/, lint/ and functions/ are build and CI tooling; the site bundle must not pull them in. FIX: move the shared code into src/ and import it from the tooling instead.",
      from: { path: "^src/", pathNot: TESTS },
      to: { path: "^(scripts|proof|lint|functions)/" },
    },
    {
      name: "no-dev-deps-in-the-site",
      severity: "error",
      comment:
        "WHY: a devDependency isn't installed in production builds and bloats nothing until it breaks the deploy. FIX: import it only from tests and tooling, or move it to dependencies.",
      from: { path: "^src/", pathNot: ["\\.test\\.tsx?$", "^src/setupTests\\.ts$"] },
      to: { dependencyTypes: ["npm-dev"], dependencyTypesNot: ["type-only"] },
    },
    {
      name: "no-undeclared-packages",
      severity: "error",
      comment:
        "WHY: a package that isn't in package.json works only by accident of hoisting. FIX: add it with pnpm add.",
      from: {},
      to: { dependencyTypes: ["npm-no-pkg", "npm-unknown"] },
    },
    {
      name: "no-unresolvable",
      severity: "error",
      comment: "WHY: an import that resolves to nothing breaks the build or the deploy. FIX: fix the path or add the package.",
      from: {},
      to: { couldNotResolve: true },
    },
  ],
  options: {
    doNotFollow: { path: "node_modules" },
    exclude: { path: "^(node_modules|dist|dist-ssr|public|cv)/" },
    tsPreCompilationDeps: true,
    tsConfig: { fileName: "tsconfig.json" },
    enhancedResolveOptions: {
      exportsFields: ["exports"],
      conditionNames: ["import", "require", "node", "default", "types"],
    },
  },
} satisfies IConfiguration;
