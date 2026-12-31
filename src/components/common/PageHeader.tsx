import type { ReactNode } from "react";
import { actionRow, pageLead, pageTitle } from "./links";

interface PageHeaderProps {
  title: string;
  intro?: string;
  actions?: ReactNode;
  screenOnly?: boolean;
}

export default function PageHeader({ title, intro, actions, screenOnly = false }: PageHeaderProps) {
  return (
    <div
      className={`page-opening on-field grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-end pt-2 sm:pt-6 ${screenOnly ? "print:hidden" : ""}`}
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
