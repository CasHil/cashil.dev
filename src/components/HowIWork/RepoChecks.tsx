import type { HowIWorkTranslations } from "../../i18n/types";
import { REPO_CHECKS, REPO_NAMES } from "./phases";

const ROWS = ["tests", "description", "pinned", "filmed", "agent", "mutation"] as const;

export default function RepoChecks({ copy }: { copy: HowIWorkTranslations["repoChecks"] }) {
  return (
    <table className="repo-checks w-full">
      <thead>
        <tr>
          <th scope="col">{copy.heading}</th>
          {REPO_NAMES.map((name) => <th key={name} scope="col">{name}</th>)}
        </tr>
      </thead>
      <tbody>
        {ROWS.map((row) => (
          <tr key={row} className="border-t border-border-subtle">
            <th scope="row">{copy.rows[row]}</th>
            {REPO_CHECKS[row].map((has, at) => (
              <td key={REPO_NAMES[at]} data-has={has}><span className="sr-only">{has ? copy.yes : copy.no}</span></td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}
