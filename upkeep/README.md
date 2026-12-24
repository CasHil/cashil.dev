# Upkeep

Every Monday `.github/workflows/upkeep.yml` measures how easy the code in my repos is to
change. What it finds goes into one issue per repo, "Weekly upkeep: code that is hard to
change", which the quality runs pick up. The issue closes itself once nothing is left. It
never blocks a pull request.

- **Hotspots**: files merged at least 5 times in 30 days where merges × levels of
  indentation is over 1,500. The idea is Adam Tornhill's: complex code only costs time where
  you keep changing it ([CodeScene](https://docs.enterprise.codescene.io/versions/6.3.3/guides/technical/hotspots.html)).
  Indentation stands for complexity as in his [maat-scripts](https://github.com/adamtornhill/maat-scripts/blob/master/miner/complexity_calculations.py),
  so one measure works for every language.
- **Hidden pairs**: two files merged together at least 5 times, in at least half of their
  average number of merges, while neither imports the other. Merges of over 30 files don't
  count. The formula, the 5 and the 30 are [Code Maat](https://github.com/adamtornhill/code-maat)'s;
  its lower bound of 30% gave mostly noise here.

Tests are left out. Code that has to stay as it is goes in `skips` in `lib/repos.ts`, with
the reason. The limits are in `lib/history.ts`: a limit that only gives noise goes up.

`node upkeep/run.ts --dry-run` measures without touching an issue.
Tests: `node --test upkeep/tests.ts` (part of `pnpm run check`).
