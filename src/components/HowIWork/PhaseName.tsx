import type { Phase } from "../../i18n/types";

export default function PhaseName({ phase, as: Name = "span" }: { phase: Phase; as?: "h2" | "span" }) {
  return (
    <>
      <span aria-hidden="true" className="opener" />
      <span>
        <Name className="phase-name block w-fit font-display font-extrabold text-2xl leading-tight text-text-primary">{phase.name}</Name>
        <span className="block text-sm text-text-muted">{phase.who}</span>
      </span>
    </>
  );
}
