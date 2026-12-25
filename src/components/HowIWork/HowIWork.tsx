import { useRef, useState } from "react";
import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { pageStack, textLink } from "../common/links";
import { useLanguage } from "../../context/LanguageContext";
import type { PhaseId } from "../../i18n/types";
import { useFreshOnReturn } from "../../platform/useFreshOnReturn";
import PhaseDetail from "./PhaseDetail";
import PhaseMap from "./PhaseMap";
import PhaseRoute from "./PhaseRoute";
import { loadSnapshot } from "./github";
import styles from "./howIWork.css?raw";
import { EXAMPLE_URL, PHASES } from "./phases";

const wrappingLink = textLink.replace("whitespace-nowrap", "");

export default function HowIWork() {
  const { t } = useLanguage();
  const numbers = useFreshOnReturn(loadSnapshot);
  const [open, setOpen] = useState<PhaseId | null>("test");
  const detail = useRef<HTMLDivElement>(null);
  const toggle = (phase: PhaseId) => {
    setOpen(phase === open ? null : phase);
    if (phase !== open) detail.current?.scrollIntoView({ block: "nearest" });
  };
  const copy = t.howIWork;

  return (
    <div className={`${pageStack} how-i-work`}>
      <style dangerouslySetInnerHTML={{ __html: styles }} />
      <div>
        <PageHeader title={copy.title} intro={copy.intro} />
        <p className="flex items-center gap-3 pt-4">
          <span aria-hidden="true" className="w-8 h-1.5 rounded-full bg-accent shrink-0" />
          <a href={EXAMPLE_URL} className={`${wrappingLink} text-base inline-flex items-center min-h-[44px]`}>{copy.change}</a>
        </p>
      </div>
      <div className="hidden xl:block -mx-12">
        <PhaseMap copy={copy} open={open} onOpen={toggle} />
      </div>
      <div className="hidden xl:block">
        <div ref={detail} className="phase-detail-top border-t border-border-subtle pb-8" />
        {PHASES.map((phase) => (
          <section key={phase} id={`phase-${phase}`} hidden={phase !== open} className="space-y-4">
            <h2 className="text-3xl leading-tight">{copy.phases[phase].name}</h2>
            <PhaseDetail phase={phase} copy={copy} numbers={numbers} />
          </section>
        ))}
      </div>
      <div className="xl:hidden"><PhaseRoute copy={copy} numbers={numbers} /></div>
      <ContactCta />
    </div>
  );
}
