import { ReactNode } from "react";
import { actionRow, pageTitle, panel, panelLead, plainTitle } from "./links";

interface PageHeaderProps {
  title: string;
  intro?: string;
  /** Buttons for what only this page offers, such as the CV downloads. The contact block at the end of the page has the email. */
  actions?: ReactNode;
  /** Leaves the panel off paper, for the CV, where only the sheet prints. */
  screenOnly?: boolean;
  /** Plain type on the page instead of the indigo panel, for pages that are a list. */
  plain?: boolean;
}

/**
 * The indigo panel that opens the work, education and CV pages. From 1024px
 * the title is on the left and the intro on the right, so the
 * panel is filled from edge to edge.
 */
export default function PageHeader({ title, intro, actions, screenOnly = false, plain = false }: PageHeaderProps) {
  if (plain) {
    return (
      <div className="grid gap-4 lg:grid-cols-2 lg:gap-12 lg:items-end pt-2 sm:pt-6">
        <h1 className={plainTitle}>{title}</h1>
        {intro && <p className="text-lg sm:text-xl leading-snug text-text-secondary max-w-[44ch] lg:justify-self-end">{intro}</p>}
      </div>
    );
  }

  return (
    <div
      className={`${panel} grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-center ${screenOnly ? "print:hidden" : ""}`}
    >
      <h1 className={pageTitle}>{title}</h1>
      <div className="space-y-6 lg:justify-self-end">
        {intro && <p className={`${panelLead} max-w-[44ch]`}>{intro}</p>}
        {actions && <div className={actionRow}>{actions}</div>}
      </div>
    </div>
  );
}
