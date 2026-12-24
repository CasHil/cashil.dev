import type { HowIWorkTranslations, PhaseId } from "../../i18n/types";
import type { Fresh } from "../../platform/useFreshOnReturn";
import Marked from "../common/Marked";
import { textLink } from "../common/links";
import type { Snapshot } from "./github";
import RepoChecks from "./RepoChecks";
import { PHASE_LINKS } from "./phases";

function Points({ points }: { points: string[] }) {
  return (
    <ul className="divide-y divide-border-subtle border-y border-border-subtle">
      {points.map((point) => <li key={point} className="py-2"><Marked text={point} /></li>)}
    </ul>
  );
}

function Labelled({ label, text }: { label: string; text: string }) {
  return (
    <div>
      <h3 className="font-sans text-base font-bold text-text-primary">{label}</h3>
      <p>{text}</p>
    </div>
  );
}

function numbersFor(phase: PhaseId, numbers: Fresh<Snapshot>, copy: HowIWorkTranslations): string | null {
  if (phase !== "build" && phase !== "test" && phase !== "deploy") return null;
  if (numbers.state !== "loaded") return copy.now[numbers.state];
  const { open, running, failed, merged } = numbers.value;
  return copy.now[phase]
    .replace("{open}", String(open))
    .replace("{running}", String(running))
    .replace("{failed}", String(failed))
    .replace("{merged}", String(merged));
}

interface PhaseDetailProps {
  phase: PhaseId;
  copy: HowIWorkTranslations;
  numbers: Fresh<Snapshot>;
}

export default function PhaseDetail({ phase, copy, numbers }: PhaseDetailProps) {
  const { how, points, me, agents, example, link } = copy.phases[phase];
  const now = numbersFor(phase, numbers, copy);
  return (
    <div className="phase-detail grid gap-x-12 gap-y-4 xl:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] max-w-[62ch] xl:max-w-none text-base">
      <div className="space-y-4">
        {how.map((text) => <p key={text}>{text}</p>)}
        {points.length > 0 && <Points points={points} />}
        {phase === "test" && <RepoChecks copy={copy.repoChecks} />}
        {phase === "maintain" && (
          <>
            <h3 className="font-sans text-base font-bold text-text-primary">{copy.labels.unsolved}</h3>
            <Points points={copy.unsolved} />
          </>
        )}
      </div>
      <div className="space-y-4">
        <Labelled label={copy.labels.me} text={me} />
        <Labelled label={copy.labels.agents} text={agents} />
        <Labelled label={copy.labels.example} text={example} />
        {link && <a href={PHASE_LINKS[phase]} className={`${textLink} inline-flex items-center min-h-[44px]`}>{link}</a>}
        {now && <Labelled label={copy.labels.now} text={now} />}
      </div>
    </div>
  );
}
