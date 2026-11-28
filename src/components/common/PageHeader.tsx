import { ReactNode } from "react";
import { useLanguage } from "../../context/LanguageContext";
import { EMAIL, actionRow, cvPdf, pageTitle, panel, panelLead, primaryButton, secondaryButton } from "./links";

interface PageHeaderProps {
  title: string;
  intro?: string;
  /** The buttons. Without this the panel offers the email and the CV. */
  actions?: ReactNode;
  /** Leaves the panel off paper, for the CV, where only the sheet prints. */
  screenOnly?: boolean;
}

/**
 * The indigo panel that opens the work, education and CV pages. From 1024px
 * the title is on the left and the line with the buttons on the right, so the
 * panel is filled from edge to edge.
 */
export default function PageHeader({ title, intro, actions, screenOnly = false }: PageHeaderProps) {
  const { t, language } = useLanguage();
  const pdf = cvPdf(language);

  return (
    <div
      className={`${panel} grid gap-5 lg:grid-cols-2 lg:gap-12 lg:items-center ${screenOnly ? "print:hidden" : ""}`}
    >
      <h1 className={pageTitle}>{title}</h1>
      <div className="space-y-6 lg:justify-self-end">
        {intro && <p className={`${panelLead} max-w-[44ch]`}>{intro}</p>}
        <div className={actionRow}>
          {actions ?? (
            <>
              <a href={`mailto:${EMAIL}`} className={primaryButton}>
                {t.contact.emailBtn}
              </a>
              <a href={pdf.url} download={pdf.fileName} className={secondaryButton}>
                {t.contact.cvBtn}
              </a>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
