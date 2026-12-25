import type { HowIWorkTranslations } from "../../i18n/types";
import { REPO_CHECKS, REPO_NAMES } from "./phases";

const ROWS = ["tests", "description", "pinned", "filmed", "agent", "mutation"] as const;

function PhoneRows({ copy }: { copy: HowIWorkTranslations["repoChecks"] }) {
  return (
    <dl className="sm:hidden divide-y divide-border-subtle border-b border-border-subtle">
      <dt className="pb-2 font-bold text-text-primary">{copy.heading}</dt>
      {ROWS.map((row) => {
        const missing = REPO_NAMES.filter((_, at) => !REPO_CHECKS[row][at]);
        return (
          <div key={row} className="flex justify-between gap-4 py-2">
            <dt className="min-w-0">{copy.rows[row]}</dt>
            <dd className="shrink-0 max-w-[50%] text-right text-text-muted">{missing.length === 0 ? copy.all : copy.allBut.replace("{repo}", missing.join(", "))}</dd>
          </div>
        );
      })}
    </dl>
  );
}

export default function RepoChecks({ copy }: { copy: HowIWorkTranslations["repoChecks"] }) {
  return (
    <>
      <PhoneRows copy={copy} />
      <table className="repo-checks w-full max-sm:hidden">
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
    </>
  );
}
