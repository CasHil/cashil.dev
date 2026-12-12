import Timeline from "../Timeline/Timeline";
import ContactCta from "../common/ContactCta";
import PageHeader from "../common/PageHeader";
import { pageStack } from "../common/links";
import { useLanguage } from "../../context/LanguageContext";

export default function WorkExperience() {
  const { t } = useLanguage();

  return (
    <div className={pageStack}>
      <PageHeader title={t.workExperience.title} intro={t.workExperience.intro} plain />
      <Timeline data={t.workExperience.items} />
      <ContactCta />
    </div>
  );
}
