import HeroSection from "./HeroSection";
import WorkHighlights from "./WorkHighlights";
import Highlights from "./Highlights";
import ContactCta from "../common/ContactCta";
import { pageStack } from "../common/links";

export default function Intro() {
  return (
    <div className={pageStack}>
      <HeroSection />
      <Highlights />
      <WorkHighlights />
      <ContactCta />
    </div>
  );
}
