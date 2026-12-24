interface Skip {
  files: RegExp;
  because: string;
}

export interface Repo {
  name: string;
  private: boolean;
  skips: Skip[];
}

export const REPOS: Repo[] = [
  { name: 'CasHil/cashil.dev', private: false, skips: [{ files: /^src\/i18n\/locales\//, because: 'words, not code' }] },
  { name: 'CasHil/blog', private: false, skips: [] },
  { name: 'CasHil/informatica', private: false, skips: [] },
  { name: 'CasHil/doubletake', private: false, skips: [] },
  {
    name: 'CasHil/olaf-rs',
    private: false,
    skips: [
      { files: /^(?!rust\/)/, because: 'the original Olaf, kept as its author wrote it' },
      { files: /^rust\/olaf\/src\/pffft\.rs$/, because: 'a translation of PFFFT, kept next to the C it follows' },
    ],
  },
  { name: 'CasHil/home', private: true, skips: [{ files: /^tooling\/skills\//, because: "skills copied from other people's repos" }] },
];

export const isSkipped = ({ skips }: Repo, file: string): boolean => skips.some(({ files }) => files.test(file));
