import type { Phase } from "../../i18n/types";

export default function PhaseName({ phase }: { phase: Phase }) {
  return (
    <>
      <span aria-hidden="true" className="opener" />
      <span>
        <span className="phase-name block w-fit font-display font-extrabold text-2xl leading-tight text-text-primary">{phase.name}</span>
        <span className="block text-sm text-text-muted">{phase.who}</span>
      </span>
    </>
  );
}
