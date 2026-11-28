import HeroSection from "./HeroSection";
import WorkHighlights from "./WorkHighlights";
import ContactCta from "../common/ContactCta";

export default function Intro() {
  return (
    <div className="space-y-10 sm:space-y-14">
      <HeroSection />
      <WorkHighlights />
      <ContactCta />
    </div>
  );
}
