import { ReactNode } from "react";
import { actionRow, pageLead, pageTitle } from "./links";

interface PageHeaderProps {
  title: string;
  intro?: string;
  /** Buttons for what only this page offers, such as the CV downloads. The contact block at the end of the page has the email. */
  actions?: ReactNode;
  /** Leaves the header off paper, for the CV, where only the sheet prints. */
  screenOnly?: boolean;
}

/**
 * The opening of the work, education and CV pages: the title in big type on
 * the page itself, no box around it. From 1024px the title is on the left and
 * the intro and buttons on the right, so the opening spans the full width.
 */
export default function PageHeader({ title, intro, actions, screenOnly = false }: PageHeaderProps) {
  return (
    <div
      className={`grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-end pt-2 sm:pt-6 ${screenOnly ? "print:hidden" : ""}`}
    >
      <h1 className={pageTitle}>{title}</h1>
      {(intro || actions) && (
        <div className="space-y-6 lg:justify-self-end">
          {intro && <p className={`${pageLead} max-w-[44ch]`}>{intro}</p>}
          {actions && <div className={actionRow}>{actions}</div>}
        </div>
      )}
    </div>
  );
}
